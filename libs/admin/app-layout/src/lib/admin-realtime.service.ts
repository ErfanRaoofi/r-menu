import { AXToastService } from '@acorex/components/toast';
import {
  Injectable,
  DestroyRef,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { ENVIRONMENT } from '@lc/environment';
import {
  AuthService,
  MenuApiClient,
  RestaurantContextService,
} from '@menu/shared-api-client';
import {
  OrderStatus,
  WaiterCallStatus,
  type OrderDto,
  type WaiterCallDto,
} from '@menu/shared-domain';
import { Subject, filter } from 'rxjs';
import { io, type Socket } from 'socket.io-client';

export interface PendingWaiterCall {
  id: string;
  tableCode: string;
  createdAt: string;
}

function buildBeepDataUri(
  frequency: number,
  durationMs: number,
  volume = 0.55,
): string {
  const sampleRate = 22050;
  const sampleCount = Math.floor((sampleRate * durationMs) / 1000);
  const samples = new Int16Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    const t = i / sampleRate;
    const attack = Math.min(1, i / 120);
    const release = Math.min(1, (sampleCount - i) / 900);
    const envelope = attack * release;
    samples[i] = Math.round(
      Math.sin(2 * Math.PI * frequency * t) * envelope * volume * 32767,
    );
  }

  const dataSize = samples.length * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);
  const writeStr = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) {
      view.setUint8(offset + i, value.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    view.setInt16(offset, samples[i], true);
    offset += 2;
  }

  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

@Injectable({ providedIn: 'root' })
export class AdminRealtimeService {
  private readonly auth = inject(AuthService);
  private readonly restaurantCtx = inject(RestaurantContextService);
  private readonly api = inject(MenuApiClient);
  private readonly toast = inject(AXToastService);
  private readonly router = inject(Router);
  private readonly env = inject(ENVIRONMENT);
  private readonly destroyRef = inject(DestroyRef);

  private socket: Socket | null = null;
  private joinedRestaurantId: string | null = null;
  private audioUnlocked = false;
  private pendingSound: 'order' | 'call' | null = null;
  private callRepeatTimer: ReturnType<typeof setInterval> | null = null;
  private readonly orderBeep = buildBeepDataUri(980, 180, 0.62);
  private readonly orderBeepHigh = buildBeepDataUri(1320, 220, 0.62);
  private readonly callBeepA = buildBeepDataUri(740, 260, 0.72);
  private readonly callBeepB = buildBeepDataUri(520, 320, 0.72);

  readonly connected = signal(false);
  readonly muted = signal(this.readMuted());
  readonly newOrdersCount = signal(0);
  readonly pendingCallsCount = signal(0);
  readonly pendingCalls = signal<PendingWaiterCall[]>([]);
  readonly acknowledgingIds = signal<ReadonlySet<string>>(new Set());

  private readonly orderCreatedSubject = new Subject<OrderDto>();
  private readonly orderUpdatedSubject = new Subject<OrderDto>();
  private readonly waiterCallSubject = new Subject<WaiterCallDto>();

  readonly orderCreated$ = this.orderCreatedSubject.asObservable();
  readonly orderUpdated$ = this.orderUpdatedSubject.asObservable();
  readonly waiterCall$ = this.waiterCallSubject.asObservable();

  constructor() {
    this.bindAudioUnlock();
    this.bindRouteBadgeClear();

    effect(() => {
      const authed = this.auth.isAuthenticated();
      const restaurant = this.restaurantCtx.restaurant();
      untracked(() => {
        if (authed && restaurant?.id) {
          this.connect(restaurant.id);
        } else {
          this.disconnect();
        }
      });
    });

    this.destroyRef.onDestroy(() => this.disconnect());
  }

  toggleMute() {
    const next = !this.muted();
    this.muted.set(next);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('adminRealtimeMuted', next ? '1' : '0');
    }
    if (next) {
      this.stopCallRepeat();
      return;
    }
    this.unlockAudio();
    this.playCallSound();
    if (this.pendingCallsCount() > 0) {
      this.startCallRepeat();
    }
  }

  clearNewOrdersBadge() {
    this.newOrdersCount.set(0);
  }

  ackCall(id: string) {
    if (this.acknowledgingIds().has(id)) {
      return;
    }
    this.acknowledgingIds.update((ids) => new Set(ids).add(id));
    this.api.updateCallStatus(id, WaiterCallStatus.ACKNOWLEDGED).subscribe({
      next: () => {
        this.removePendingCall(id);
        this.clearAcknowledging(id);
      },
      error: () => this.clearAcknowledging(id),
    });
  }

  isAcknowledging(id: string) {
    return this.acknowledgingIds().has(id);
  }

  private clearAcknowledging(id: string) {
    this.acknowledgingIds.update((ids) => {
      const next = new Set(ids);
      next.delete(id);
      return next;
    });
  }

  private removePendingCall(id: string) {
    this.pendingCalls.update((rows) => rows.filter((row) => row.id !== id));
    this.pendingCallsCount.set(this.pendingCalls().length);
    if (this.pendingCallsCount() === 0) {
      this.stopCallRepeat();
    }
  }

  private connect(restaurantId: string) {
    if (this.socket?.connected && this.joinedRestaurantId === restaurantId) {
      this.refreshBadges(restaurantId);
      return;
    }

    if (!this.socket) {
      this.socket = io(this.socketUrl(), {
        path: '/socket.io',
        transports: ['websocket', 'polling'],
        autoConnect: true,
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1000,
      });

      this.socket.on('connect', () => {
        this.connected.set(true);
        if (this.joinedRestaurantId) {
          this.socket?.emit('join-restaurant', {
            restaurantId: this.joinedRestaurantId,
          });
        }
      });

      this.socket.io.on('reconnect', () => {
        if (this.joinedRestaurantId) {
          this.socket?.emit('join-restaurant', {
            restaurantId: this.joinedRestaurantId,
          });
        }
      });

      this.socket.on('disconnect', () => this.connected.set(false));

      this.socket.on('connect_error', () => this.connected.set(false));

      this.socket.on('order-created', (payload: OrderDto) =>
        this.onOrderCreated(payload),
      );
      this.socket.on('order-updated', (payload: OrderDto) =>
        this.onOrderUpdated(payload),
      );
      this.socket.on('waiter-call', (payload: WaiterCallDto) =>
        this.onWaiterCall(payload),
      );
    }

    this.joinedRestaurantId = restaurantId;
    if (this.socket.connected) {
      this.socket.emit('join-restaurant', { restaurantId });
    } else {
      this.socket.connect();
    }

    this.refreshBadges(restaurantId);
  }

  private disconnect() {
    this.stopCallRepeat();
    this.pendingCalls.set([]);
    this.pendingCallsCount.set(0);
    this.newOrdersCount.set(0);
    this.joinedRestaurantId = null;
    this.connected.set(false);
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
  }

  private socketUrl(): string {
    if (this.env.realtimeURL) {
      return this.env.realtimeURL;
    }
    const api = this.env.apiURL || '';
    if (!api || api.startsWith('/')) {
      return '/realtime';
    }
    const origin = api.replace(/\/api\/v1\/?$/, '');
    return `${origin}/realtime`;
  }

  private refreshBadges(restaurantId: string) {
    this.api.listOrders(restaurantId, OrderStatus.SUBMITTED).subscribe({
      next: (orders) => {
        this.newOrdersCount.update((n) => Math.max(n, orders.length));
      },
      error: () => undefined,
    });

    this.api.listCalls(restaurantId, WaiterCallStatus.PENDING).subscribe({
      next: (calls) => {
        this.syncPendingCalls(calls);
        if (this.pendingCallsCount() > 0 && !this.muted()) {
          this.startCallRepeat();
        } else {
          this.stopCallRepeat();
        }
      },
      error: () => undefined,
    });
  }

  private syncPendingCalls(calls: WaiterCallDto[]) {
    const pending = calls
      .filter((call) => call.status === WaiterCallStatus.PENDING)
      .map((call) => this.toPendingCall(call))
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    this.pendingCalls.set(pending);
    this.pendingCallsCount.set(pending.length);
  }

  private toPendingCall(call: WaiterCallDto): PendingWaiterCall {
    return {
      id: call.id,
      tableCode: call.table?.code || call.tableId || '؟',
      createdAt: call.createdAt,
    };
  }

  private onOrderCreated(order: OrderDto) {
    if (!order?.id || order.restaurantId !== this.joinedRestaurantId) {
      return;
    }
    this.orderCreatedSubject.next(order);

    const onOrdersPage = this.router.url.split('?')[0].startsWith('/orders');
    if (!onOrdersPage) {
      this.newOrdersCount.update((n) => n + 1);
    }

    const table = order.table?.code
      ? `میز ${order.table.code}`
      : 'سفارش سالن';
    this.toast.show({
      title: 'سفارش جدید',
      content: table,
      color: 'primary',
      timeOut: 7000,
      icon: 'fa-regular fa-bell',
    });
    this.notifyBrowser('سفارش جدید', table);
    this.playOrderSound();
  }

  private onOrderUpdated(order: OrderDto) {
    if (!order?.id || order.restaurantId !== this.joinedRestaurantId) {
      return;
    }
    this.orderUpdatedSubject.next(order);
  }

  private onWaiterCall(call: WaiterCallDto) {
    if (!call?.id || call.restaurantId !== this.joinedRestaurantId) {
      return;
    }
    this.waiterCallSubject.next(call);

    if (call.status === WaiterCallStatus.PENDING) {
      const exists = this.pendingCalls().some((row) => row.id === call.id);
      this.pendingCalls.update((rows) => {
        const next = exists
          ? rows.map((row) => (row.id === call.id ? this.toPendingCall(call) : row))
          : [this.toPendingCall(call), ...rows];
        return next;
      });
      this.pendingCallsCount.set(this.pendingCalls().length);

      if (!exists) {
        const table = call.table?.code
          ? `میز ${call.table.code}`
          : 'میز نامشخص';
        this.toast.show({
          title: 'درخواست گارسون',
          content: `${table} گارسون را صدا زد`,
          color: 'warning',
          timeOut: 10000,
          icon: 'fa-regular fa-bell',
        });
        this.notifyBrowser('درخواست گارسون', `${table} گارسون را صدا زد`);
        this.playCallSound();
        this.startCallRepeat();
      }
      return;
    }

    this.removePendingCall(call.id);
    this.clearAcknowledging(call.id);
  }

  private bindRouteBadgeClear() {
    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((e) => {
        const url = e.urlAfterRedirects.split('?')[0];
        if (url === '/orders' || url.startsWith('/orders/')) {
          this.clearNewOrdersBadge();
        }
      });
  }

  private bindAudioUnlock() {
    if (typeof document === 'undefined') {
      return;
    }
    const unlock = () => this.unlockAudio();
    document.addEventListener('pointerdown', unlock, { passive: true });
    document.addEventListener('keydown', unlock);
    document.addEventListener('touchstart', unlock, { passive: true });
  }

  private unlockAudio() {
    if (this.audioUnlocked) {
      if (this.pendingSound) {
        const queued = this.pendingSound;
        this.pendingSound = null;
        if (queued === 'call') {
          this.playCallSound();
        } else {
          this.playOrderSound();
        }
      }
      return;
    }
    this.audioUnlocked = true;
    this.requestBrowserPermission();
    // Warm up playback pipeline with a near-silent clip.
    void this.playClip(buildBeepDataUri(440, 40, 0.01));
    if (this.pendingSound) {
      const queued = this.pendingSound;
      this.pendingSound = null;
      if (queued === 'call') {
        this.playCallSound();
      } else {
        this.playOrderSound();
      }
    }
  }

  private playOrderSound() {
    if (this.muted()) {
      return;
    }
    if (!this.audioUnlocked) {
      this.pendingSound = 'order';
      return;
    }
    void this.playClip(this.orderBeep);
    setTimeout(() => void this.playClip(this.orderBeepHigh), 160);
  }

  private playCallSound() {
    if (this.muted()) {
      return;
    }
    if (!this.audioUnlocked) {
      this.pendingSound = 'call';
      return;
    }
    void this.playClip(this.callBeepA);
    setTimeout(() => void this.playClip(this.callBeepB), 280);
    setTimeout(() => void this.playClip(this.callBeepA), 600);
  }

  private async playClip(src: string) {
    if (typeof Audio === 'undefined') {
      return;
    }
    try {
      const audio = new Audio(src);
      audio.volume = 1;
      await audio.play();
    } catch {
      this.audioUnlocked = false;
      this.pendingSound = this.pendingSound || 'call';
    }
  }

  private startCallRepeat() {
    if (this.callRepeatTimer || this.muted()) {
      return;
    }
    this.callRepeatTimer = setInterval(() => {
      if (this.pendingCallsCount() > 0 && !this.muted()) {
        this.playCallSound();
      } else {
        this.stopCallRepeat();
      }
    }, 8000);
  }

  private stopCallRepeat() {
    if (this.callRepeatTimer) {
      clearInterval(this.callRepeatTimer);
      this.callRepeatTimer = null;
    }
  }

  private requestBrowserPermission() {
    if (typeof Notification === 'undefined') {
      return;
    }
    if (Notification.permission === 'default') {
      void Notification.requestPermission();
    }
  }

  private notifyBrowser(title: string, body: string) {
    if (typeof Notification === 'undefined' || typeof document === 'undefined') {
      return;
    }
    if (Notification.permission !== 'granted') {
      return;
    }
    try {
      new Notification(title, {
        body,
        silent: false,
        tag: `r-menu-${title}`,
      });
    } catch {
      // ignore
    }
  }

  private readMuted(): boolean {
    if (typeof localStorage === 'undefined') {
      return false;
    }
    return localStorage.getItem('adminRealtimeMuted') === '1';
  }
}
