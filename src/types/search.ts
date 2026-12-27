export interface SearchResult {
  id: string;
  type:
    | "article"
    | "magazine"
    | "chaupal_post"
    | "chaupal_discussion"
    | "chaupal_group"
    | "author"
    | "category"
    | "tag"
    | "qna_question";
  title: string;
  subtitle?: string;
  thumbnail?: string;
  url: string;
  author?: string;
  date?: string;
  score: number; // Internal ranking score
  meta?: any; // Additional metadata
}
