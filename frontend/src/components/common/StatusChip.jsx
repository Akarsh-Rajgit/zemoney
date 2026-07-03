import { Chip } from "@mui/material";

const CONFIG = {
  draft:           { label:"Draft",           color:"default" },
  sent:            { label:"Sent",            color:"info" },
  partially_paid:  { label:"Partial",         color:"warning" },
  paid:            { label:"Paid",            color:"success" },
  overdue:         { label:"Overdue",         color:"error" },
  cancelled:       { label:"Cancelled",       color:"default" },
  pending_approval:{ label:"Pending Approval",color:"warning" },
  approved:        { label:"Approved",        color:"success" },
  rejected:        { label:"Rejected",        color:"error" },
  ordered:         { label:"Ordered",         color:"info" },
  received:        { label:"Received",        color:"success" },
  active:          { label:"Active",          color:"success" },
  inactive:        { label:"Inactive",        color:"default" },
};

export default function StatusChip({ status, size="small" }) {
  const cfg = CONFIG[status] || { label: status, color: "default" };
  return <Chip label={cfg.label} color={cfg.color} size={size} sx={{ fontWeight:500, borderRadius:1 }} />;
}
