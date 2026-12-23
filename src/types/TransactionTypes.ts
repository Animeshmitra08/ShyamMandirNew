export interface Transaction {
  id: string;
  memberId: string;
  accountHolderName: string;
  transactionId: string;
  transAmount: number;
  transResponse: string;
  transDatetime: string; // ISO date string
  createdBy: string;
  createdOn: string; // ISO date string
  status: number;
}
