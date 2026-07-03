import { Box, CircularProgress, Typography } from "@mui/material";
export default function LoadingSpinner({ message="Loading…", fullPage=false }) {
  return (
    <Box sx={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center",
        gap:2, ...(fullPage ? { minHeight:"60vh" } : { py:6 }) }}>
      <CircularProgress size={40} />
      {message && <Typography variant="body2" color="text.secondary">{message}</Typography>}
    </Box>
  );
}
