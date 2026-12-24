import axios from "axios";
import { Member } from "../types/Login";
import { getAuthToken, setAuthToken, triggerLogout } from "./AuthToken";
import { Service, ServiceList } from "../types/ServiceTypes";
import { Event as TempleEvent } from "../types/EventTypes";
import { FileUploadResponse } from "../types/FileUploadTypes";
import { Role } from "../types/RoleMasterTypes";
import { Transaction } from "../types/TransactionTypes";
import { FirebaseTokenTypes, FirebaseTokenPayload, SendNotificationRequest } from "../types/FirebaseTokenTypes";
import { GalleryItem } from "../types/GalleryTypes";

function normalizeMember(raw: any): Member {
  return {
    id:             raw.Id            ?? raw.id            ?? "",
    memberID:       raw.MemberID      ?? raw.memberID      ?? 0,
    username:       raw.Username      ?? raw.username      ?? "",
    password:       raw.Password      ?? raw.password      ?? "",
    fullname:       raw.FullName      ?? raw.Fullname      ?? raw.fullname ?? "",
    fathers:        raw.Fathers       ?? raw.fathers       ?? "",
    email:          raw.Email         ?? raw.email         ?? "",
    images:         raw.Images        ?? raw.images        ?? "",
    mobileNo:       raw.MobileNo      ?? raw.mobileNo      ?? "",
    address:        raw.Address       ?? raw.address       ?? "",
    martialStatus:  raw.MartialStatus ?? raw.martialStatus ?? "",
    gender:         raw.Gender        ?? raw.gender        ?? "",
    roleName:       raw.RoleName      ?? raw.roleName      ?? "",
    roleID:         raw.RoleID        ?? raw.roleID        ?? "",
    joiningDate:    raw.JoiningDate   ?? raw.joiningDate   ?? "",
    annualPayment:  raw.AnnualPayment ?? raw.annualPayment ?? "",
    createdBy:      raw.CreatedBy     ?? raw.createdBy     ?? "",
    createdOn:      raw.CreatedOn     ?? raw.createdOn     ?? "",
    updatedBy:      raw.UpdatedBy     ?? raw.updatedBy     ?? "",
    updatedOn:      raw.UpdatedOn     ?? raw.updatedOn     ?? "",
    status:         raw.Status        ?? raw.status        ?? 0,
    apvRemark:      raw.ApvRemark     ?? raw.apvRemark     ?? "",
    token:          raw.Token         ?? raw.token         ?? "",
  };
}

const Base_url = process.env.EXPO_PUBLIC_API_URL?.trim();

const api = axios.create({
    baseURL: Base_url,
    timeout: 15000,
    headers: {
        "Content-Type": "application/json"
    },
});

api.interceptors.request.use((config) => {
    const token = getAuthToken();
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error?.response?.status === 401) {
            setAuthToken(null);
            triggerLogout();
        }
        return Promise.reject(error);
    }
);

export const AuthLogin = async (jsonData: string) => {
    try {
        const response = await api.post("/AuthLogin", jsonData);
        return response.data as Member;
    } catch (error) {
        console.error("Login error:", error);
        throw error;
    }
};

export const MemberMaster = {
    getAll: async () => {
        try {
            const res = await api.get("/MemberMaster/ALL");
            return (res.data as any[]).map(normalizeMember);
        } catch (e : any) {
            throw e?.response?.data;
        }
    },
    getAct: async () => {
        try {
            const res = await api.get("/MemberMaster/ACT");
            return (res.data as any[]).map(normalizeMember);
        } catch (error : any) {
            throw error?.response?.data;
        }
    },
    post: async ( data : Partial<Member>) => {
        console.log(data);
        
        try {
            const res = await api.post("/MemberMaster", data);
            return res.data;
        } catch (error : any) {
            console.log(error);

            throw error?.response?.data;
        }
    },
    signup: async (data: Partial<Member>) => {
        try {
            const res = await api.post("/MemberMaster/Member/WithoutAuth", data);
            console.log("Signup response:", res.data);
            return res.data;
        } catch (error : any) {
            throw error?.response?.data;
        }
    }
}

export const ServiceApi = {
    post: async ( data: Service) => {
        try {
            const res = await api.post("/ServicesMaster", data);
            return res.data;
        } catch (error : any) {
            console.log(error?.response?.data);
            throw error?.response?.data;
        }
    },
    getAct: async (): Promise<ServiceList> => {
        try {
            const res = await api.get("/ServicesMaster/ACT");
            return res.data as ServiceList;
        } catch (error : any) {
            throw error?.response?.data;
        }
    }
}

// Full URL for an uploaded image — the API serves images at /FileUpload/GetImage/{filename}.
// Passes through values that are already complete URIs (http, file, data, content).
export const getImageUrl = (filename?: string): string => {
    if (!filename) return "";
    if (/^(https?:|file:|data:|content:)/i.test(filename)) return filename;
    return `${Base_url}/FileUpload/GetImage/${encodeURIComponent(filename)}`;
};

// Image source for <Image> with the Bearer token attached — GetImage requires auth,
// and the axios interceptor doesn't apply to Image component requests.
export const getImageSource = (filename?: string) => {
    const uri = getImageUrl(filename);
    if (!uri) return undefined;
    const token = getAuthToken();
    // Local/data URIs don't need (and shouldn't get) the auth header
    if (!token || !uri.startsWith(Base_url ?? "")) return { uri };
    return { uri, headers: { Authorization: `Bearer ${token}` } };
};

export const fileUploadApi = {
    post: async (imageUri: string) => {
        try {
            const filename = imageUri.split("/").pop() ?? "image.jpg";
            const ext = filename.split(".").pop()?.toLowerCase() ?? "jpg";
            const formData = new FormData();
            formData.append("file", {
                uri: imageUri,
                name: filename,
                type: `image/${ext === "jpg" ? "jpeg" : ext}`,
            } as any);
            const res = await api.post("/FileUpload/UPLOAD", formData, {
                headers: { "Content-Type": "multipart/form-data" },
            });
            return res.data as FileUploadResponse;
        } catch (error : any) {
            throw error?.response?.data;
        }
    },
    get: async (filename : string) => {
        try {
            const res = await api.get(`FileUpload/GetImage/${filename}`);
            return res.data;
        } catch (error : any) {
            throw error?.response?.data;
        }
    }
}


function normalizeEvent(raw: any): TempleEvent {
    return {
        id:            raw.ID            ?? raw.id            ?? undefined,
        eventName:     raw.EventName     ?? raw.eventName     ?? "",
        description:   raw.Description   ?? raw.description   ?? "",
        image:         raw.Image         ?? raw.image         ?? "",
        eventDate:     raw.EventDate     ?? raw.eventDate     ?? "",
        startTime:     raw.StartTime     ?? raw.startTime     ?? "",
        endTime:       raw.EndTime       ?? raw.endTime       ?? "",
        venue:         raw.Venue         ?? raw.venue         ?? "",
        organizer:     raw.Organizer     ?? raw.organizer     ?? "",
        contactNumber: raw.ContactNumber ?? raw.contactNumber ?? "",
        updatedBy:     raw.UpdatedBy     ?? raw.updatedBy     ?? undefined,
        updatedOn:     raw.UpdatedOn     ?? raw.updatedOn     ?? undefined,
        createdBy:     raw.CreatedBy     ?? raw.createdBy     ?? undefined,
        createdOn:     raw.CreatedOn     ?? raw.createdOn     ?? undefined,
        status:        raw.Status        ?? raw.status        ?? 0,
    };
}

export const EventsApi = {
    post: async (data: TempleEvent) => {
        try {
            const res = await api.post("/EventMaster", data);
            return res.data;
        } catch (error : any) {
            throw error?.response?.data;
        }
    },
    get: async (): Promise<TempleEvent[]> => {
        try {
            const res = await api.get("/EventMaster");
            return (res.data as any[]).map(normalizeEvent);
        } catch (error : any) {
            throw error?.response?.data;
        }
    }
}


function normalizeRole(raw: any): Role {
    return {
        id:        raw.ID        ?? raw.id        ?? undefined,
        roleName:  raw.RoleName  ?? raw.roleName  ?? "",
        roleDesc:  raw.RoleDesc  ?? raw.roleDesc  ?? "",
        createdBy: raw.CreatedBy ?? raw.createdBy ?? "",
        createdOn: raw.CreatedOn ?? raw.createdOn ?? "",
        updatedBy: raw.UpdatedBy ?? raw.updatedBy ?? "",
        updatedOn: raw.UpdatedOn ?? raw.updatedOn ?? "",
        status:    raw.Status    ?? raw.status    ?? 0,
    };
}

function normalizeTransaction(raw: any): Transaction {
    return {
        id:                raw.Id                ?? raw.id                ?? "",
        memberId:          raw.MemberId          ?? raw.MemberID          ?? raw.memberId ?? "",
        accountHolderName: raw.AccountHolderName ?? raw.accountHolderName ?? "",
        transactionId:     raw.TransactionId     ?? raw.transactionId     ?? "",
        transAmount:       Number(raw.TransAmount ?? raw.transAmount ?? 0),
        transResponse:     raw.TransResponse     ?? raw.transResponse     ?? "",
        transDatetime:     raw.TransDatetime     ?? raw.transDatetime     ?? "",
        createdBy:         raw.CreatedBy         ?? raw.createdBy         ?? "",
        createdOn:         raw.CreatedOn         ?? raw.createdOn         ?? "",
        status:            raw.Status            ?? raw.status            ?? 0,
    };
}

export const TransactionApi = {
    get: async (): Promise<Transaction[]> => {
        try {
            const res = await api.get("/PaymentTransaction/ALL");
            return (res.data as any[]).map(normalizeTransaction);
        } catch (error : any) {
            throw error?.response?.data;
        }
    },
    post: async (data: Partial<Transaction>) => {
        try {
            const res = await api.post("/PaymentTransaction", data);
            return res.data;
        } catch (error : any) {
            throw error?.response?.data;
        }
    }
}

export const RoleMasterApi = {
    post: async (data: Role) => {
        // DEBUG: role save logging — shows in the Metro terminal / dev tools console in dev builds only.
        if (__DEV__) {
            console.log(`[RoleMaster] POST ${Base_url ?? "(EXPO_PUBLIC_API_URL not set)"}/RoleMaster`);
            console.log("[RoleMaster] payload:", JSON.stringify(data, null, 2));
        }
        try {
            const res = await api.post("/RoleMaster", data);
            if (__DEV__) console.log(`[RoleMaster] response ${res.status}:`, JSON.stringify(res.data, null, 2));
            return res.data;
        } catch (error : any) {
            if (__DEV__) {
                console.log(
                    "[RoleMaster] FAILED",
                    "\n  status:", error?.response?.status ?? "(no response)",
                    "\n  server said:", JSON.stringify(error?.response?.data, null, 2),
                    "\n  error:", error?.code, error?.message,
                );
            }
            // With no server response (timeout, offline) response.data is undefined — rethrow the
            // original error so the form shows a real message instead of a generic one.
            throw error?.response?.data ?? error;
        }
    },
    get: async (): Promise<Role[]> => {
        try {
            const res = await api.get("/RoleMaster");
            // DEBUG: confirms whether a saved role actually comes back from the server.
            if (__DEV__) console.log(`[RoleMaster] GET ${res.status}: ${(res.data as any[])?.length ?? 0} rows`, JSON.stringify(res.data, null, 2));
            return (res.data as any[]).map(normalizeRole);
        } catch (error : any) {
            throw error?.response?.data;
        }
    }
}

//gallery api------------------
function normalizeGalleryItem(raw: any): GalleryItem {
    return {
        id:          raw.Id          ?? raw.ID          ?? raw.id          ?? undefined,
        headerName:  raw.HeaderName  ?? raw.headerName  ?? "",
        description: raw.Description ?? raw.description ?? "",
        photo:       raw.Photo       ?? raw.photo       ?? "",
        galleryJson: raw.GalleryJson ?? raw.galleryJson ?? "",
        createdBy:   raw.CreatedBy   ?? raw.createdBy   ?? "",
        createdOn:   raw.CreatedOn   ?? raw.createdOn   ?? "",
        updatedBy:   raw.UpdatedBy   ?? raw.updatedBy   ?? "",
        updatedOn:   raw.UpdatedOn   ?? raw.updatedOn   ?? "",
        status:      raw.Status      ?? raw.status      ?? 0,
    };
}

export const galleryApi = {
    get: async (): Promise<GalleryItem[]> => {
        try {
            const res = await api.get("/GalleryMaster");
            return (res.data as any[]).map(normalizeGalleryItem);
        } catch (error : any) {
            throw error?.response?.data;
        }
    },
    // The API upserts on Id: when an Id is passed the existing row is updated
    // (caption edits, likes, comments, replies); without one a new gallery
    // item is inserted. Fields are sent in the API's PascalCase form — the
    // reverse of normalizeGalleryItem — so the backend recognizes the Id.
    post: async (data: GalleryItem) => {
        const payload: Record<string, unknown> = {
            id:          data.id          ?? undefined,
            headerName:  data.headerName,
            description: data.description,
            photo:       data.photo,
            galleryJson: data.galleryJson,
            createdBy:   data.createdBy,
            createdOn:   data.createdOn,
            updatedBy:   data.updatedBy,
            updatedOn:   data.updatedOn,
            status:      data.status,
        };
        if (data.id) payload.Id = data.id;
        try {
            const res = await api.post("/GalleryMaster", payload);
            return res.data;
        } catch (error : any) {
            console.log("GalleryMaster save error:", error?.response?.data ?? error);
            throw error?.response?.data;
        }
    },
}

//save token to database
export const postTokenToDatabase = async (data: FirebaseTokenPayload) => {
  try {
    const res = await api.post(`/FirebaseToken`, data);
    return res;
  } catch (error: any) {
    throw error?.response?.data;
  }
}

//get token to database
export const getFirebaseToken = async (): Promise<FirebaseTokenTypes[]> => {
  try {
    const res = await api.get(`/FirebaseToken`);
    return (res.data);
  } catch (error: any) {
    throw error?.response?.data;
  }
}

//post notification payload
export const postNotification = async (data: SendNotificationRequest) => {
  try {
    const res = await api.post(`/FirebaseToken/send`, data);
    return res;
  } catch (error: any) {
    throw error?.response?.data;
  }
}