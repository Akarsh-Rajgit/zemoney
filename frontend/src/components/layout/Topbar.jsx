import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppBar, Toolbar, IconButton, Box, Avatar, Menu, MenuItem,
         Typography, Divider, Tooltip } from "@mui/material";
import MenuIcon      from "@mui/icons-material/Menu";
import DarkModeIcon  from "@mui/icons-material/DarkMode";
import LightModeIcon from "@mui/icons-material/LightMode";
import LogoutIcon    from "@mui/icons-material/Logout";
import { toggleSidebar, toggleDarkMode } from "@/store";
import { useAuth } from "@/hooks/useAuth";
import NotificationBell from "./NotificationBell";

export default function Topbar() {
  const dispatch = useDispatch();
  const darkMode = useSelector((s) => s.app.darkMode);
  const { user, logout } = useAuth();
  const [anchor, setAnchor] = useState(null);
  const initials = (user?.name||"U").split(" ").map(w=>w[0]).join("").toUpperCase().slice(0,2);

  return (
    <AppBar position="sticky" elevation={0}
      sx={{ bgcolor:"background.paper", borderBottom:"1px solid", borderColor:"divider", color:"text.primary" }}>
      <Toolbar sx={{ gap:1 }}>
        <IconButton onClick={()=>dispatch(toggleSidebar())} size="small"><MenuIcon /></IconButton>
        <Box sx={{ flexGrow:1 }} />
        <Tooltip title={darkMode?"Light mode":"Dark mode"}>
          <IconButton onClick={()=>dispatch(toggleDarkMode())} size="small">
            {darkMode ? <LightModeIcon /> : <DarkModeIcon />}
          </IconButton>
        </Tooltip>
        <NotificationBell />
        <Tooltip title={user?.name||""}>
          <IconButton onClick={(e)=>setAnchor(e.currentTarget)} size="small" sx={{ ml:.5 }}>
            <Avatar sx={{ width:32, height:32, bgcolor:"primary.main", fontSize:13 }}>{initials}</Avatar>
          </IconButton>
        </Tooltip>
        <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={()=>setAnchor(null)}
          transformOrigin={{ horizontal:"right", vertical:"top" }}
          anchorOrigin={{ horizontal:"right", vertical:"bottom" }}
          PaperProps={{ sx:{ mt:1, minWidth:200 } }}>
          <Box sx={{ px:2, py:1.5 }}>
            <Typography variant="subtitle2">{user?.name}</Typography>
            <Typography variant="caption" color="text.secondary">{user?.email}</Typography>
            <Typography variant="caption" display="block" color="primary.main" sx={{ mt:.25 }}>
              {user?.role?.toUpperCase()}
            </Typography>
          </Box>
          <Divider />
          <MenuItem onClick={()=>{ setAnchor(null); logout(); }} sx={{ color:"error.main" }}>
            <LogoutIcon fontSize="small" sx={{ mr:1 }} /> Logout
          </MenuItem>
        </Menu>
      </Toolbar>
    </AppBar>
  );
}
