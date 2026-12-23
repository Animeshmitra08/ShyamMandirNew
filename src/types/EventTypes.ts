export interface Event {
  id?: string;
  eventName: string;
  description: string;
  image: string;
  eventDate: string; // ISO date string
  startTime: string;
  endTime: string;
  venue: string;
  organizer: string;
  contactNumber: string;
  updatedBy?: string;
  updatedOn?: string; // ISO date string
  createdBy?: string;
  createdOn?: string; // ISO date string
  status: number;
}
