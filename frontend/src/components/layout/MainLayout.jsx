import { Box } from "@mui/material";
import { Outlet } from "react-router-dom";
import { useSelector } from "react-redux";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";

export default function MainLayout() {
  const open = useSelector((s) => s.app.sidebarOpen);
  const w = open ? 240 : 64;
  return (
    <Box sx={{ display:"flex", minHeight:"100vh" }}>
      <Sidebar width={w} open={open} />
      <Box component="main" sx={{ flexGrow:1, ml:`${w}px`, transition:"margin .2s ease",
          display:"flex", flexDirection:"column", minHeight:"100vh", bgcolor:"background.default" }}>
        <Topbar />
        <Box sx={{ p:3, flexGrow:1 }}><Outlet /></Box>
      </Box>
    </Box>
  );
}
