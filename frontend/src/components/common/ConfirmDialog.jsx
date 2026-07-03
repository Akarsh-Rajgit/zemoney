import { Dialog, DialogTitle, DialogContent, DialogActions,
         Button, Typography } from "@mui/material";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";

export default function ConfirmDialog({ open, title="Are you sure?", message, onConfirm, onCancel,
    confirmText="Delete", confirmColor="error", loading=false }) {
  return (
    <Dialog open={open} onClose={onCancel} maxWidth="xs" fullWidth>
      <DialogTitle sx={{ display:"flex", alignItems:"center", gap:1 }}>
        <WarningAmberIcon color={confirmColor} />{title}
      </DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary">{message}</Typography>
      </DialogContent>
      <DialogActions sx={{ px:3, pb:2 }}>
        <Button onClick={onCancel} disabled={loading}>Cancel</Button>
        <Button variant="contained" color={confirmColor} onClick={onConfirm} disabled={loading}>
          {loading ? "Processing…" : confirmText}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
