export interface ServiceJsonData {
  sevaTitle: string;
  pandit: string;
  timing: string;
  sevaCategory: string;
  donationAmount: string;
}

export interface Service {
  Id?: string;
  ServiceName: string;
  ServiceDescription: string;
  ServiceImage: string;
  ServiceJsonData: ServiceJsonData;
  CreatedBy: string;
  CreatedOn: string; // ISO date string
  Status: number;
}

export type ServiceList = Service[];
