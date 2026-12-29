export interface StudentReview {
  id: string;
  institutionId: string;
  authorUid?: string;
  authorName?: string;
  rating: number;
  comment?: string;
  createdAt: string;
}

export interface ReviewStats {
  rating: number;
  reviewCount: number;
}

export interface SubmitReviewInput {
  institutionId: string;
  rating: number;
  authorName?: string;
  comment?: string;
}

export type EditableSuggestionField =
  | 'briefing_ar'
  | 'briefing_en'
  | 'fees'
  | 'admission'
  | 'contact'
  | 'majors'
  | 'other';

export interface EditSuggestion {
  id: string;
  institutionId: string;
  institutionName: string;
  field: EditableSuggestionField;
  suggestedValue: string;
  note?: string;
  authorUid: string;
  authorName: string;
  authorEmail?: string;
  createdAt: string;
}
