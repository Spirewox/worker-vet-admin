import axios, { isAxiosError } from "axios";

const base_url = import.meta.env.VITE_BASE_URL;

/** The server sends one message or a list of them, some written like "job_title is required". */
const asError = (error: unknown) => {
  if (!isAxiosError(error)) return error;
  const sent = error.response?.data?.message;
  const first = Array.isArray(sent) ? sent[0] : sent;
  if (typeof first !== "string" || !first) return new Error(error.message || "An error occurred");
  return new Error(Array.isArray(sent) ? first.split("_").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ") : first);
};


export const axiosGet = async (endpoint: string, withAuth?: boolean) => {
  try {
    const res = await axios.get(`${base_url}${endpoint}`,{withCredentials : withAuth});
    return res.data;
  } catch (error) {
    throw asError(error);
  }
};

export const axiosPost = async (
  endpoint: string,
  data?: object,
  withAuth?: boolean,
  // extraHeader?: object
) => {
  try {
    const res = await axios.post(`${base_url}${endpoint}`, data, {withCredentials : withAuth});
    return res.data;
  } catch (error) {
    throw asError(error);
  }
};

export const axiosPatch = async (
  endpoint: string,
  data?: object,
  withAuth?: boolean,
  // extraHeader?: object
) => {
  try {
    const res = await axios.patch(`${base_url}${endpoint}`, data,{withCredentials : withAuth});
    return res.data;
  } catch (error) {
    throw asError(error);
  }
};

export const axiosPut = async (
  endpoint: string,
  data?: object,
  withAuth?: boolean,
  // extraHeader?: object
) => {
  try {
    const res = await axios.put(`${base_url}${endpoint}`, data, {withCredentials : withAuth});
    return res.data;
  } catch (error) {
    throw asError(error);
  }
};

export const axiosDelete = async (endpoint: string, withAuth?: boolean) => {
  try {
    const res = await axios.delete(`${base_url}${endpoint}`, {withCredentials : withAuth});
    return res.data;
  } catch (error) {
    throw asError(error);
  }
};
