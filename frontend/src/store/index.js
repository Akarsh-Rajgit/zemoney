import { configureStore, createSlice } from "@reduxjs/toolkit";

const authSlice = createSlice({
  name:"auth",
  initialState:{
    user: (() => { try { return JSON.parse(localStorage.getItem("user")); } catch { return null; } })(),
    isAuthenticated: !!localStorage.getItem("access_token"),
    loading:false, error:null,
  },
  reducers:{
    loginStart:(s)=>{ s.loading=true; s.error=null; },
    loginSuccess:(s,a)=>{
      s.loading=false; s.isAuthenticated=true; s.user=a.payload.user;
      localStorage.setItem("access_token",a.payload.access_token);
      localStorage.setItem("refresh_token",a.payload.refresh_token);
      localStorage.setItem("user",JSON.stringify(a.payload.user));
    },
    loginFailure:(s,a)=>{ s.loading=false; s.error=a.payload; },
    logout:(s)=>{
      s.user=null; s.isAuthenticated=false;
      ["access_token","refresh_token","user"].forEach(k=>localStorage.removeItem(k));
    },
    updateUser:(s,a)=>{ s.user={...s.user,...a.payload}; localStorage.setItem("user",JSON.stringify(s.user)); },
    clearError:(s)=>{ s.error=null; },
  },
});

const appSlice = createSlice({
  name:"app",
  initialState:{
    darkMode: localStorage.getItem("darkMode")==="true",
    sidebarOpen: true,
    notifications:[], unreadCount:0,
  },
  reducers:{
    toggleDarkMode:(s)=>{ s.darkMode=!s.darkMode; localStorage.setItem("darkMode",s.darkMode); },
    toggleSidebar:(s)=>{ s.sidebarOpen=!s.sidebarOpen; },
    setSidebarOpen:(s,a)=>{ s.sidebarOpen=a.payload; },
    setNotifications:(s,a)=>{ s.notifications=a.payload; s.unreadCount=a.payload.filter(n=>!n.is_read).length; },
    markAllNotificationsRead:(s)=>{ s.notifications.forEach(n=>n.is_read=true); s.unreadCount=0; },
  },
});

export const store = configureStore({
  reducer:{ auth:authSlice.reducer, app:appSlice.reducer },
  middleware:(gDM)=>gDM({serializableCheck:false}),
});

export const { loginStart,loginSuccess,loginFailure,logout,updateUser,clearError } = authSlice.actions;
export const { toggleDarkMode,toggleSidebar,setSidebarOpen,setNotifications,markAllNotificationsRead } = appSlice.actions;
export default store;
