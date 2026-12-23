export interface Member {
  id: string;              // GUID
  memberID: number;
  username: string;
  password: string;
  fullname: string;
  fathers: string;
  email: string;
  images: string;
  mobileNo: string;
  address: string;
  martialStatus: string;
  gender: string;
  roleName: string;
  roleID: string;          // GUID
  joiningDate: string;     // ISO date string
  annualPayment: string;
  createdBy: string;
  createdOn: string;       // ISO date string
  updatedBy: string;
  updatedOn: string;       // ISO date string
  status: number;
  apvRemark?: string;
  token: string;
}

export type MemberResponse = Member[];

export interface LoginRequest {
  username: string;
  password: string;
}
