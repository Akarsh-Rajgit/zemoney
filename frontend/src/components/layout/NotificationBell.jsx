import { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import { IconButton, Badge, Popover, Box, Typography, List, ListItem,
         ListItemText, Button, Divider, Tooltip } from "@mui/material";
import NotificationsIcon from "@mui/icons-material/Notifications";
import { notificationsAPI } from "@/services/api";
import { setNotifications, markAllNotificationsRead } from "@/store";

export default function NotificationBell() {
  const dispatch = useDispatch();
  const { notifications, unreadCount } = useSelector((s) => s.app);
  const [anchor, setAnchor] = useState(null);

  useEffect(() => {
    fetch(); const id = setInterval(fetch, 60000); return ()=>clearInterval(id);
  }, []);

  async function fetch() {
    try { const { data } = await notificationsAPI.list(); dispatch(setNotifications(data.notifications)); }
    catch (_) {}
  }

  return (
    <>
      <Tooltip title="Notifications">
        <IconButton size="small" onClick={(e)=>setAnchor(e.currentTarget)}>
          <Badge badgeContent={unreadCount} color="error" max={99}><NotificationsIcon /></Badge>
        </IconButton>
      </Tooltip>
      <Popover open={Boolean(anchor)} anchorEl={anchor} onClose={()=>setAnchor(null)}
        anchorOrigin={{ vertical:"bottom", horizontal:"right" }}
        transformOrigin={{ vertical:"top", horizontal:"right" }}
        PaperProps={{ sx:{ width:360, maxHeight:480 } }}>
        <Box sx={{ px:2, py:1.5, display:"flex", alignItems:"center", justifyContent:"space-between" }}>
          <Typography variant="subtitle1" fontWeight={600}>Notifications</Typography>
          {unreadCount>0 && (
            <Button size="small" onClick={async()=>{ await notificationsAPI.markAllRead(); dispatch(markAllNotificationsRead()); }}>
              Mark all read
            </Button>
          )}
        </Box>
        <Divider />
        <List dense disablePadding sx={{ overflow:"auto", maxHeight:380 }}>
          {notifications.length===0
            ? <Box sx={{ p:3, textAlign:"center" }}><Typography variant="body2" color="text.secondary">No notifications</Typography></Box>
            : notifications.map(n=>(
              <ListItem key={n.id} sx={{ bgcolor:n.is_read?"transparent":"action.hover",
                  borderBottom:"1px solid", borderColor:"divider", alignItems:"flex-start" }}>
                <ListItemText
                  primary={<Typography variant="body2" fontWeight={n.is_read?400:600}>{n.title}</Typography>}
                  secondary={<>
                    <Typography variant="caption" display="block">{n.message}</Typography>
                    <Typography variant="caption" color="text.disabled">
                      {new Date(n.created_at).toLocaleString("en-IN")}
                    </Typography>
                  </>} />
              </ListItem>
            ))
          }
        </List>
      </Popover>
    </>
  );
}
