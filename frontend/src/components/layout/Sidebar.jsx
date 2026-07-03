import { useLocation, useNavigate } from "react-router-dom";
import { Box, Drawer, List, ListItem, ListItemButton, ListItemIcon, ListItemText, Tooltip, Typography, Divider } from "@mui/material";
import DashboardIcon    from "@mui/icons-material/Dashboard";
import PeopleIcon       from "@mui/icons-material/People";
import StoreIcon        from "@mui/icons-material/Store";
import ReceiptIcon      from "@mui/icons-material/Receipt";
import ShoppingCartIcon from "@mui/icons-material/ShoppingCart";
import BarChartIcon     from "@mui/icons-material/BarChart";
import SettingsIcon     from "@mui/icons-material/Settings";

const NAV = [
  { label:"Dashboard",       path:"/dashboard",       icon:<DashboardIcon /> },
  { label:"Customers",       path:"/customers",       icon:<PeopleIcon /> },
  { label:"Vendors",         path:"/vendors",         icon:<StoreIcon /> },
  { label:"Invoices",        path:"/invoices",        icon:<ReceiptIcon /> },
  { label:"Purchase Orders", path:"/purchase-orders", icon:<ShoppingCartIcon /> },
  { label:"Reports",         path:"/reports",         icon:<BarChartIcon /> },
];

const SX = {
  paper:{
    bgcolor:"#0A1929", color:"#B2BAC2", overflowX:"hidden", borderRight:"none",
    transition:"width .2s ease", boxSizing:"border-box",
  },
};

export default function Sidebar({ width, open }) {
  const location = useLocation();
  const navigate = useNavigate();
  const active = (path) => location.pathname.startsWith(path);

  return (
    <Drawer variant="permanent" sx={{ width, flexShrink:0, "& .MuiDrawer-paper":{ ...SX.paper, width } }}>
      <Box sx={{ px:2, py:2.5, display:"flex", alignItems:"center", gap:1 }}>
        <Box sx={{ width:32, height:32, borderRadius:1, bgcolor:"primary.main",
            display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
          <Typography sx={{ color:"#fff", fontWeight:700, fontSize:14 }}>Z</Typography>
        </Box>
        {open && <Typography sx={{ color:"#fff", fontWeight:700, fontSize:16 }}>ZeMoney</Typography>}
      </Box>
      <Divider sx={{ borderColor:"rgba(255,255,255,.08)" }} />
      <List sx={{ px:1, mt:1, flexGrow:1 }}>
        {NAV.map(({ label, path, icon }) => (
          <Tooltip key={path} title={!open ? label : ""} placement="right">
            <ListItem disablePadding sx={{ mb:.5 }}>
              <ListItemButton onClick={()=>navigate(path)} sx={{
                borderRadius:1.5, px:1.5,
                bgcolor: active(path) ? "primary.main" : "transparent",
                color: active(path) ? "#fff" : "#B2BAC2",
                "&:hover":{ bgcolor: active(path) ? "primary.main" : "rgba(255,255,255,.06)", color:"#fff" },
                "& .MuiListItemIcon-root":{ color:"inherit", minWidth:36 },
              }}>
                <ListItemIcon>{icon}</ListItemIcon>
                {open && <ListItemText primary={label} primaryTypographyProps={{ fontSize:14 }} />}
              </ListItemButton>
            </ListItem>
          </Tooltip>
        ))}
      </List>
      <Divider sx={{ borderColor:"rgba(255,255,255,.08)" }} />
      <List sx={{ px:1, pb:1 }}>
        <Tooltip title={!open ? "Settings" : ""} placement="right">
          <ListItemButton onClick={()=>navigate("/settings")} sx={{
            borderRadius:1.5, px:1.5, color:"#B2BAC2",
            "&:hover":{ bgcolor:"rgba(255,255,255,.06)", color:"#fff" },
            "& .MuiListItemIcon-root":{ color:"inherit", minWidth:36 },
          }}>
            <ListItemIcon><SettingsIcon /></ListItemIcon>
            {open && <ListItemText primary="Settings" primaryTypographyProps={{ fontSize:14 }} />}
          </ListItemButton>
        </Tooltip>
      </List>
    </Drawer>
  );
}
