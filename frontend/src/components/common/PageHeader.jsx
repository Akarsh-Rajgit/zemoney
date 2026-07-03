import { Box, Typography, Breadcrumbs, Link } from "@mui/material";
import { useNavigate } from "react-router-dom";

export default function PageHeader({ title, subtitle, breadcrumbs=[], action }) {
  const navigate = useNavigate();
  return (
    <Box sx={{ mb:3 }}>
      {breadcrumbs.length>0 && (
        <Breadcrumbs sx={{ mb:1 }}>
          {breadcrumbs.map((b,i)=>
            i<breadcrumbs.length-1
              ? <Link key={i} underline="hover" color="inherit" sx={{ cursor:"pointer" }}
                  onClick={()=>b.path&&navigate(b.path)}>{b.label}</Link>
              : <Typography key={i} color="text.primary" variant="body2">{b.label}</Typography>
          )}
        </Breadcrumbs>
      )}
      <Box sx={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", flexWrap:"wrap", gap:2 }}>
        <Box>
          <Typography variant="h5" fontWeight={600}>{title}</Typography>
          {subtitle && <Typography variant="body2" color="text.secondary" sx={{ mt:.5 }}>{subtitle}</Typography>}
        </Box>
        {action && <Box>{action}</Box>}
      </Box>
    </Box>
  );
}
