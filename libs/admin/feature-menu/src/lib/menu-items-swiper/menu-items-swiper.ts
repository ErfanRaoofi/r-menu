import { AsyncPipe, CurrencyPipe, DecimalPipe, NgClass } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  input,
  output,
  viewChild,
} from '@angular/core';
import Swiper from 'swiper';
import { Keyboard, Navigation, Pagination } from 'swiper/modules';
import type { SwiperOptions } from 'swiper/types';
import { AXFormatModule, AXFormatService } from '@acorex/core/format';
import { AXButtonComponent } from "@acorex/components/button";
import { AXDecoratorIconComponent } from "@acorex/components/decorators";
import { AXLoadingComponent } from "@acorex/components/loading";


export interface MenuItemSlide {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
  details: string | null;
  price: number;
  imageUrl: string | null;
  rating: number;
  isPopular: boolean;
  isAvailable: boolean;
}

@Component({
  selector: 'menu-items-swiper',
  standalone: true,
  imports: [CurrencyPipe, AXFormatModule, AsyncPipe, NgClass, DecimalPipe, AXButtonComponent, AXDecoratorIconComponent, AXLoadingComponent],
  templateUrl: './menu-items-swiper.html',
  styleUrl: './menu-items-swiper.css',
})
export class MenuItemsSwiperComponent implements AfterViewInit, OnDestroy {
  readonly items = input.required<MenuItemSlide[]>();
  readonly expandedItemId = input<string | null>(null);
  /** Item id currently being updated (availability toggle). */
  readonly updatingItemId = input<string | null>(null);

  readonly editItem = output<MenuItemSlide>();
  readonly toggleAvailability = output<MenuItemSlide>();
  readonly deleteItem = output<MenuItemSlide>();
  readonly toggleDetails = output<string>();

  private readonly swiperRoot = viewChild<ElementRef<HTMLElement>>('swiperRoot');
  private swiper: Swiper | null = null;

  constructor() {
    effect(() => {
      this.items();
      queueMicrotask(() => this.swiper?.update());
    });
  }

  ngAfterViewInit() {
    const el = this.swiperRoot()?.nativeElement;
    if (!el) {
      return;
    }

    const options: SwiperOptions = {
      modules: [Navigation, Pagination, Keyboard],
      slidesPerView: 'auto',
      spaceBetween: 12,
      keyboard: { enabled: true },
      observer: true,
      observeParents: true,
      breakpoints: {
        640: { slidesPerView: 'auto', spaceBetween: 16 },
        1024: { slidesPerView: 'auto', spaceBetween: 16 },
      },
      navigation: {
        nextEl: el.querySelector('.swiper-button-next'),
        prevEl: el.querySelector('.swiper-button-prev'),
      },
      pagination: {
        el: el.querySelector('.swiper-pagination'),
        clickable: true,
      },
    };

    this.swiper = new Swiper(el, options);
  }

  ngOnDestroy() {
    this.swiper?.destroy(true, true);
    this.swiper = null;
  }
}
