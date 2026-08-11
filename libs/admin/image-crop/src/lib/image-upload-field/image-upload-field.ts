import {
  Component,
  ElementRef,
  HostListener,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { AXUploaderZoneDirective, type AXUploaderFileChangeEvent } from '@acorex/cdk/uploader';
import { AXButtonComponent } from '@acorex/components/button';
import { AXDecoratorModule } from '@acorex/components/decorators';
import { AXLabelModule } from '@acorex/components/label';
import { AXLoadingComponent } from '@acorex/components/loading';
import { MenuApiClient } from '@menu/shared-api-client';
import { resolveMediaUrl } from '@menu/shared-domain';
import { cropAndCompressImage } from '../compress-image';
import {
  IMAGE_UPLOAD_PRESETS,
  type ImageUploadPreset,
} from '../image-upload.types';

@Component({
  selector: 'menu-image-upload-field',
  standalone: true,
  imports: [
    AXDecoratorModule,
    AXLabelModule,
    AXButtonComponent,
    AXLoadingComponent,
    AXUploaderZoneDirective,
  ],
  templateUrl: './image-upload-field.html',
  styleUrl: './image-upload-field.css',
})
export class ImageUploadFieldComponent {
  private readonly api = inject(MenuApiClient);

  readonly label = input('تصویر');
  readonly hint = input('فایل را بکشید و رها کنید یا برای انتخاب کلیک کنید');
  readonly previewUrl = input<string | null>(null);
  readonly preset = input<ImageUploadPreset>('square');
  readonly aspectRatio = input<number | null>(null);
  readonly maxDimension = input<number | null>(null);
  readonly disabled = input(false);
  readonly canClear = input(true);
  readonly previewClass = input('h-32 w-44 rounded-lg object-cover');

  readonly urlChange = output<string>();
  readonly cleared = output<void>();
  readonly uploadingChange = output<boolean>();

  readonly uploading = signal(false);
  readonly cropOpen = signal(false);
  readonly cropSaving = signal(false);
  readonly cropObjectUrl = signal<string | null>(null);
  readonly scale = signal(1);
  readonly offsetX = signal(0);
  readonly offsetY = signal(0);
  readonly imageNatural = signal({ w: 0, h: 0 });
  readonly frameWidth = signal(0);
  readonly frameHeight = signal(0);

  private readonly cropStage = viewChild<ElementRef<HTMLElement>>('cropStage');

  private pendingFile: File | null = null;
  private dragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private dragOriginX = 0;
  private dragOriginY = 0;
  minScale = 1;

  get resolvedPreview(): string | null {
    return resolveMediaUrl(this.previewUrl()) || this.previewUrl();
  }

  get config() {
    const base = IMAGE_UPLOAD_PRESETS[this.preset()];
    return {
      aspectRatio: this.aspectRatio() ?? base.aspectRatio,
      maxDimension: this.maxDimension() ?? base.maxDimension,
      mimeType: base.mimeType,
    };
  }

  onFileChange(event: AXUploaderFileChangeEvent) {
    if (this.uploading() || this.disabled() || this.cropOpen()) {
      return;
    }

    const file = event.files?.[0];
    if (!file) {
      return;
    }
    if (!file.type.startsWith('image/')) {
      alert('فقط فایل تصویری مجاز است');
      return;
    }

    this.openCropper(file);
  }

  clear() {
    if (this.uploading() || this.disabled()) {
      return;
    }
    this.cleared.emit();
  }

  cancelCrop() {
    this.revokeCropUrl();
    this.pendingFile = null;
    this.cropOpen.set(false);
  }

  async confirmCrop() {
    if (!this.pendingFile || this.cropSaving()) {
      return;
    }

    const crop = this.computeNaturalCrop();
    if (!crop) {
      alert('برش تصویر نامعتبر است');
      return;
    }

    this.cropSaving.set(true);
    try {
      const compressed = await cropAndCompressImage(this.pendingFile, crop, {
        maxDimension: this.config.maxDimension,
        quality: 0.92,
        mimeType: this.config.mimeType,
        fileName: this.pendingFile.name,
      });
      this.uploadCompressed(compressed);
    } catch {
      this.cropSaving.set(false);
      alert('پردازش تصویر ناموفق بود');
    }
  }

  onImageLoaded(event: Event) {
    const img = event.target as HTMLImageElement;
    this.imageNatural.set({ w: img.naturalWidth, h: img.naturalHeight });
    this.resetCropTransform();
  }

  onPointerDown(event: PointerEvent) {
    if (!this.cropOpen() || this.cropSaving()) {
      return;
    }
    this.dragging = true;
    this.dragStartX = event.clientX;
    this.dragStartY = event.clientY;
    this.dragOriginX = this.offsetX();
    this.dragOriginY = this.offsetY();
    (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
  }

  onPointerMove(event: PointerEvent) {
    if (!this.dragging) {
      return;
    }
    const dx = event.clientX - this.dragStartX;
    const dy = event.clientY - this.dragStartY;
    this.offsetX.set(this.dragOriginX + dx);
    this.offsetY.set(this.dragOriginY + dy);
    this.clampOffsets();
  }

  onPointerUp(event: PointerEvent) {
    if (!this.dragging) {
      return;
    }
    this.dragging = false;
    try {
      (event.currentTarget as HTMLElement).releasePointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
  }

  onScaleInput(value: string | number) {
    const next = Number(value);
    if (!Number.isFinite(next)) {
      return;
    }
    this.scale.set(Math.max(this.minScale, Math.min(4, next)));
    this.clampOffsets();
  }

  @HostListener('window:keydown.escape')
  onEscape() {
    if (this.cropOpen() && !this.cropSaving()) {
      this.cancelCrop();
    }
  }

  private openCropper(file: File) {
    this.revokeCropUrl();
    this.pendingFile = file;
    this.cropObjectUrl.set(URL.createObjectURL(file));
    this.scale.set(1);
    this.offsetX.set(0);
    this.offsetY.set(0);
    this.cropOpen.set(true);
  }

  private resetCropTransform() {
    const stage = this.cropStage()?.nativeElement;
    const { w, h } = this.imageNatural();
    if (!stage || !w || !h) {
      return;
    }

    const frame = this.frameSize(stage.clientWidth, stage.clientHeight);
    this.frameWidth.set(frame.width);
    this.frameHeight.set(frame.height);
    this.minScale = Math.max(frame.width / w, frame.height / h);
    this.scale.set(this.minScale);
    this.offsetX.set(0);
    this.offsetY.set(0);
  }

  private frameSize(stageW: number, stageH: number) {
    const ratio = this.config.aspectRatio;
    let width = stageW * 0.86;
    let height = width / ratio;
    if (height > stageH * 0.86) {
      height = stageH * 0.86;
      width = height * ratio;
    }
    return { width, height };
  }

  private clampOffsets() {
    const stage = this.cropStage()?.nativeElement;
    const { w, h } = this.imageNatural();
    if (!stage || !w || !h) {
      return;
    }
    const frameW = this.frameWidth() || this.frameSize(stage.clientWidth, stage.clientHeight).width;
    const frameH = this.frameHeight() || this.frameSize(stage.clientWidth, stage.clientHeight).height;
    const scaledW = w * this.scale();
    const scaledH = h * this.scale();
    const maxX = Math.max(0, (scaledW - frameW) / 2);
    const maxY = Math.max(0, (scaledH - frameH) / 2);
    this.offsetX.set(Math.min(maxX, Math.max(-maxX, this.offsetX())));
    this.offsetY.set(Math.min(maxY, Math.max(-maxY, this.offsetY())));
  }

  private computeNaturalCrop() {
    const stage = this.cropStage()?.nativeElement;
    const { w, h } = this.imageNatural();
    if (!stage || !w || !h) {
      return null;
    }

    const frameW = this.frameWidth();
    const frameH = this.frameHeight();
    if (!frameW || !frameH) {
      return null;
    }

    const s = this.scale();
    const scaledW = w * s;
    const scaledH = h * s;
    const imageLeft = (stage.clientWidth - scaledW) / 2 + this.offsetX();
    const imageTop = (stage.clientHeight - scaledH) / 2 + this.offsetY();
    const frameLeft = (stage.clientWidth - frameW) / 2;
    const frameTop = (stage.clientHeight - frameH) / 2;

    const x = (frameLeft - imageLeft) / s;
    const y = (frameTop - imageTop) / s;
    const width = frameW / s;
    const height = frameH / s;

    return {
      x: Math.max(0, Math.min(w - 1, x)),
      y: Math.max(0, Math.min(h - 1, y)),
      width: Math.max(1, Math.min(w, width)),
      height: Math.max(1, Math.min(h, height)),
    };
  }

  private uploadCompressed(file: File) {
    this.setUploading(true);
    this.api.uploadImage(file).subscribe({
      next: (res) => {
        this.urlChange.emit(res.url);
        this.revokeCropUrl();
        this.pendingFile = null;
        this.cropOpen.set(false);
        this.cropSaving.set(false);
        this.setUploading(false);
      },
      error: () => {
        this.cropSaving.set(false);
        this.setUploading(false);
        alert('آپلود تصویر ناموفق بود');
      },
    });
  }

  private setUploading(value: boolean) {
    this.uploading.set(value);
    this.uploadingChange.emit(value);
  }

  private revokeCropUrl() {
    const url = this.cropObjectUrl();
    if (url) {
      URL.revokeObjectURL(url);
    }
    this.cropObjectUrl.set(null);
  }
}
