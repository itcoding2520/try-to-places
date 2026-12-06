export interface Place {
    id: string;
    name: string;
    slug: string;
    specialties: string | null;
    address: string | null;
    latitude: number | null;
    longitude: number | null;
    place_types: string[];
    average_dish_price_vnd: number | null;
    status: 'want_to_try' | 'visited' | 'want_to_return';
    is_public: boolean;
    is_owner: boolean;
    is_saved: boolean;
    public_review_summary: { average_rating: number; review_count: number } | null;
    images: PlaceImage[];
}

export interface PlaceImage {
    id: string;
    image_type: 'place' | 'menu';
    sort_order: number;
    url: string;
}

export interface PlaceVisit {
    id: string;
    visited_at: string;
    amount_spent_vnd: number | null;
    notes: string | null;
    dishes_to_order: string | null;
    food_rating: number | null;
    value_rating: number | null;
    atmosphere_rating: number | null;
    images: { id: string; url: string }[];
}
