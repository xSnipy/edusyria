export interface StudentReview {
  id: string;
  institutionId: string;
  authorName: string;
  majorName?: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface ReviewStats {
  rating: number;
  reviewCount: number;
}

export interface SubmitReviewInput {
  institutionId: string;
  authorName: string;
  majorName?: string;
  rating: number;
  comment: string;
}
