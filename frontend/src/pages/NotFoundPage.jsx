import { Box, Typography, Button } from "@mui/material";
import { useNavigate } from "react-router-dom";

export default function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <Box sx={{ minHeight:"100vh", display:"flex", flexDirection:"column",
        alignItems:"center", justifyContent:"center", bgcolor:"background.default", gap:2 }}>
      <Typography variant="h1" fontWeight={800} color="primary.main" sx={{ fontSize:{ xs:80,md:120 }, lineHeight:1 }}>
        404
      </Typography>
      <Typography variant="h5" fontWeight={600}>Page not found</Typography>
      <Typography variant="body1" color="text.secondary">
        The page you're looking for doesn't exist or has been moved.
      </Typography>
      <Button variant="contained" size="large" onClick={() => navigate("/dashboard")} sx={{ mt:1 }}>
        Back to Dashboard
      </Button>
    </Box>
  );
}
