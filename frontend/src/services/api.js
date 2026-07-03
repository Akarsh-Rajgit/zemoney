import axios from "axios";

const BASE = import.meta.env.VITE_API_BASE_URL || "/api/v1";

const api = axios.create({ baseURL:BASE, timeout:30000, headers:{"Content-Type":"application/json"} });

api.interceptors.request.use(cfg=>{
  const t = localStorage.getItem("access_token");
  if(t) cfg.headers.Authorization=`Bearer ${t}`;
  return cfg;
});

let refreshing=false, queue=[];
const flush=(err,token)=>{ queue.forEach(p=>err?p.reject(err):p.resolve(token)); queue=[]; };

api.interceptors.response.use(r=>r, async err=>{
  const orig=err.config;
  if(err.response?.status===401 && !orig._retry){
    if(refreshing) return new Promise((res,rej)=>queue.push({resolve:res,reject:rej}))
      .then(t=>{ orig.headers.Authorization=`Bearer ${t}`; return api(orig); });
    orig._retry=true; refreshing=true;
    const rt=localStorage.getItem("refresh_token");
    if(!rt){ _logout(); return Promise.reject(err); }
    try{
      const {data}=await axios.post(`${BASE}/auth/refresh`,{},{headers:{Authorization:`Bearer ${rt}`}});
      localStorage.setItem("access_token",data.access_token);
      api.defaults.headers.common.Authorization=`Bearer ${data.access_token}`;
      flush(null,data.access_token);
      orig.headers.Authorization=`Bearer ${data.access_token}`;
      return api(orig);
    }catch(e){ flush(e); _logout(); return Promise.reject(e); }
    finally{ refreshing=false; }
  }
  return Promise.reject(err);
});

function _logout(){ ["access_token","refresh_token","user"].forEach(k=>localStorage.removeItem(k)); window.location.href="/login"; }

export const authAPI={
  login:(d)=>api.post("/auth/login",d), register:(d)=>api.post("/auth/register",d),
  logout:()=>api.post("/auth/logout"), me:()=>api.get("/auth/me"),
  forgotPassword:(email)=>api.post("/auth/forgot-password",{email}),
  resetPassword:(token,password)=>api.post("/auth/reset-password",{token,password}),
};
export const customersAPI={
  list:(p)=>api.get("/customers/",{params:p}), get:(id)=>api.get(`/customers/${id}`),
  create:(d)=>api.post("/customers/",d), update:(id,d)=>api.put(`/customers/${id}`,d),
  delete:(id)=>api.delete(`/customers/${id}`), invoices:(id)=>api.get(`/customers/${id}/invoices`),
};
export const vendorsAPI={
  list:(p)=>api.get("/vendors/",{params:p}), get:(id)=>api.get(`/vendors/${id}`),
  create:(d)=>api.post("/vendors/",d), update:(id,d)=>api.put(`/vendors/${id}`,d),
  delete:(id)=>api.delete(`/vendors/${id}`),
};
export const invoicesAPI={
  list:(p)=>api.get("/invoices/",{params:p}), get:(id)=>api.get(`/invoices/${id}`),
  create:(d)=>api.post("/invoices/",d), update:(id,d)=>api.put(`/invoices/${id}`,d),
  delete:(id)=>api.delete(`/invoices/${id}`),
  downloadPDF:(id)=>api.get(`/invoices/${id}/pdf`,{responseType:"blob"}),
  sendEmail:(id,d)=>api.post(`/invoices/${id}/email`,d),
  recordPayment:(id,d)=>api.post(`/invoices/${id}/payments`,d),
};
export const purchaseOrdersAPI={
  list:(p)=>api.get("/purchase-orders/",{params:p}), get:(id)=>api.get(`/purchase-orders/${id}`),
  create:(d)=>api.post("/purchase-orders/",d), update:(id,d)=>api.put(`/purchase-orders/${id}`,d),
  submit:(id)=>api.post(`/purchase-orders/${id}/submit`),
  approve:(id)=>api.post(`/purchase-orders/${id}/approve`),
  reject:(id,reason)=>api.post(`/purchase-orders/${id}/reject`,{reason}),
  delete:(id)=>api.delete(`/purchase-orders/${id}`),
};
export const dashboardAPI={
  summary:()=>api.get("/dashboard/summary"),
  monthlyRevenue:()=>api.get("/dashboard/monthly-revenue"),
  invoiceBreakdown:()=>api.get("/dashboard/invoice-status-breakdown"),
  topCustomers:()=>api.get("/dashboard/top-customers"),
  upcomingDues:()=>api.get("/dashboard/upcoming-dues"),
};
export const reportsAPI={
  sales:(p)=>api.get("/reports/sales",{params:p}),
  purchases:(p)=>api.get("/reports/purchases",{params:p}),
  gst:(p)=>api.get("/reports/gst",{params:p}),
  exportExcel:(type,p)=>api.get(`/reports/${type}/export/excel`,{params:p,responseType:"blob"}),
  exportPDF:(type,p)=>api.get(`/reports/${type}/export/pdf`,{params:p,responseType:"blob"}),
};
export const notificationsAPI={
  list:()=>api.get("/notifications/"),
  markRead:(id)=>api.put(`/notifications/${id}/read`),
  markAllRead:()=>api.put("/notifications/read-all"),
};
export default api;
