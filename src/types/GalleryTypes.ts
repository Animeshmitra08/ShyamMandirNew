export interface GalleryItem {
  id?: string; // UUID
  headerName: string;
  description: string;
  photo: string;        // URL or base64
  galleryJson: string;  // JSON string (needs parsing)
  createdBy: string;
  createdOn: string; // ISO date
  updatedBy: string;
  updatedOn: string; // ISO date
  status: number;
}
