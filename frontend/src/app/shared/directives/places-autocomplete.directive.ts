import {
  Directive,
  ElementRef,
  EventEmitter,
  Input,
  NgZone,
  OnDestroy,
  Output,
  AfterViewInit,
} from '@angular/core';
import { environment } from '../../../environments/environment';
import { loadGoogleMaps } from '../../core/utils/google-maps-loader';

export interface PlaceSelectedEvent {
  address: string;
  latitude: number;
  longitude: number;
}

/** Autocomplete Google Places sur un input natif (création mission). */
@Directive({
  selector: '[appPlacesAutocomplete]',
  standalone: true,
})
export class PlacesAutocompleteDirective implements AfterViewInit, OnDestroy {
  /** Codes pays ISO (ex. ml, sn). */
  @Input() appPlacesAutocompleteCountries: string[] = ['ml', 'sn', 'ci', 'bf', 'ne', 'tg', 'bj', 'gw'];

  @Output() placeSelected = new EventEmitter<PlaceSelectedEvent>();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private autocomplete?: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private listener?: any;

  constructor(
    private el: ElementRef<HTMLInputElement>,
    private ngZone: NgZone,
  ) {}

  ngAfterViewInit(): void {
    const key = environment.googleMapsApiKey?.trim();
    if (!key) return;

    loadGoogleMaps(key).then((maps) => {
      if (!maps?.places) return;
      this.autocomplete = new maps.places.Autocomplete(this.el.nativeElement, {
        fields: ['formatted_address', 'geometry'],
        componentRestrictions: { country: this.appPlacesAutocompleteCountries },
      });
      this.listener = this.autocomplete.addListener('place_changed', () => {
        const place = this.autocomplete.getPlace();
        const loc = place?.geometry?.location;
        const address = (place?.formatted_address as string) || this.el.nativeElement.value;
        if (!loc || !address) return;
        this.ngZone.run(() => {
          this.placeSelected.emit({
            address,
            latitude: loc.lat(),
            longitude: loc.lng(),
          });
        });
      });
    }).catch(() => {
      /* pas de clé / réseau — saisie manuelle + géocodage serveur à la création */
    });
  }

  ngOnDestroy(): void {
    if (this.listener) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const g = (window as any).google;
      g?.maps?.event?.removeListener(this.listener);
    }
    this.autocomplete = undefined;
  }
}
