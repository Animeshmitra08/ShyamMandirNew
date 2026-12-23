export interface Role {
  id?: string;
  roleName: string;
  roleDesc: string;
  createdBy: string;
  createdOn: string; // ISO date string
  updatedBy: string;
  updatedOn: string; // ISO date string
  status: number;
}
