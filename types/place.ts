export interface Place {
    id: string;
    name: string;
    specialties: string | null;
    address: string | null;
    place_types: string[];
    average_dish_price_vnd: number | null;
    status: 'want_to_try' | 'visited' | 'want_to_return';
    images: PlaceImage[];
}

export interface PlaceImage {
    id: string;
    image_type: 'place' | 'menu';
    sort_order: number;
    url: string;
}
