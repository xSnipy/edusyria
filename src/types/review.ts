export interface ReviewStats {
  rating: number;
  reviewCount: number;
}

export interface SubmitRatingInput {
  institutionId: string;
  rating: number;
}
