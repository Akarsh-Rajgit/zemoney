import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Box, Button, Card, TextField, InputAdornment, IconButton, Tooltip,
         Table, TableBody, TableCell, TableHead, TableRow, TablePagination,
         Select, MenuItem, FormControl, InputLabel } from "@mui/material";
import AddIcon      from "@mui/icons-material/Add";
import SearchIcon   from "@mui/icons-material/Search";
import VisibilityIcon from "@mui/icons-material/Visibility";
import DownloadIcon from "@mui/icons-material/Download";
import DeleteIcon   from "@mui/icons-material/Delete";
import { invoicesAPI } from "@/services/api";
import PageHeader from "@/components/common/PageHeader";
import StatusChip from "@/components/common/StatusChip";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { useNotify } from "@/hooks/useNotify";

const STATUSES=["","draft","sent","partially_paid","paid","overdue","cancelled"];

export default function InvoicesPage() {
  const navigate=useNavigate(); const notify=useNotify();
  const [rows,setRows]=useState([]); const [total,setTotal]=useState(0);
  const [page,setPage]=useState(0); const [rowsPerPage,setRowsPerPage]=useState(20);
  const [search,setSearch]=useState(""); const [statusFilter,setStatusFilter]=useState("");
  const [deleteTarget,setDeleteTarget]=useState(null); const [deleting,setDeleting]=useState(false);

  const load=useCallback(async()=>{
    try{
      const {data}=await invoicesAPI.list({page:page+1,per_page:rowsPerPage,search,status:statusFilter||undefined});
      setRows(data.invoices); setTotal(data.pagination.total);
    }catch(_){ notify.error("Failed to load invoices"); }
  },[page,rowsPerPage,search,statusFilter]);

  useEffect(()=>{ load(); },[load]);

  const downloadPDF=async(id,number)=>{
    try{
      const res=await invoicesAPI.downloadPDF(id);
      const url=URL.createObjectURL(new Blob([res.data],{type:"application/pdf"}));
      Object.assign(document.createElement("a"),{href:url,download:`Invoice-${number}.pdf`}).click();
      URL.revokeObjectURL(url);
    }catch(_){ notify.error("PDF download failed"); }
  };

  const doDelete=async()=>{
    setDeleting(true);
    try{ await invoicesAPI.delete(deleteTarget.id); notify.success("Invoice deleted"); setDeleteTarget(null); load(); }
    catch(e){ notify.error(e.response?.data?.error||"Delete failed"); } finally{ setDeleting(false); }
  };

  const fmt=(v)=>`₹${parseFloat(v||0).toLocaleString("en-IN",{minimumFractionDigits:2})}`;

  return (
    <>
      <PageHeader title="Invoices" subtitle={`${total} total invoices`}
        action={<Button variant="contained" startIcon={<AddIcon />} onClick={()=>navigate("/invoices/new")}>New Invoice</Button>} />
      <Card>
        <Box sx={{ p:2, display:"flex", gap:2, flexWrap:"wrap" }}>
          <TextField size="small" placeholder="Search invoice # or customer…" value={search}
            onChange={(e)=>{ setSearch(e.target.value); setPage(0); }}
            InputProps={{ startAdornment:<InputAdornment position="start"><SearchIcon fontSize="small"/></InputAdornment> }}
            sx={{ width:280 }} />
          <FormControl size="small" sx={{ minWidth:160 }}>
            <InputLabel>Status</InputLabel>
            <Select value={statusFilter} label="Status" onChange={(e)=>{ setStatusFilter(e.target.value); setPage(0); }}>
              {STATUSES.map(s=><MenuItem key={s} value={s}>{s||"All"}</MenuItem>)}
            </Select>
          </FormControl>
        </Box>
        <Table size="small">
          <TableHead><TableRow>
            {["Invoice #","Date","Due Date","Customer","Total","Outstanding","Status","Actions"].map(h=><TableCell key={h}>{h}</TableCell>)}
          </TableRow></TableHead>
          <TableBody>
            {rows.map(inv=>(
              <TableRow key={inv.id} hover>
                <TableCell sx={{ fontFamily:"monospace",fontSize:12,fontWeight:600 }}>{inv.invoice_number}</TableCell>
                <TableCell>{new Date(inv.invoice_date).toLocaleDateString("en-IN")}</TableCell>
                <TableCell>{new Date(inv.due_date).toLocaleDateString("en-IN")}</TableCell>
                <TableCell>{inv.customer_name}</TableCell>
                <TableCell sx={{ fontWeight:500 }}>{fmt(inv.total_amount)}</TableCell>
                <TableCell>{fmt(inv.outstanding_amount)}</TableCell>
                <TableCell><StatusChip status={inv.status} /></TableCell>
                <TableCell>
                  <Tooltip title="View"><IconButton size="small" onClick={()=>navigate(`/invoices/${inv.id}`)}><VisibilityIcon fontSize="small"/></IconButton></Tooltip>
                  <Tooltip title="Download PDF"><IconButton size="small" onClick={()=>downloadPDF(inv.id,inv.invoice_number)}><DownloadIcon fontSize="small"/></IconButton></Tooltip>
                  {inv.status==="draft" && <Tooltip title="Delete"><IconButton size="small" color="error" onClick={()=>setDeleteTarget(inv)}><DeleteIcon fontSize="small"/></IconButton></Tooltip>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <TablePagination component="div" count={total} page={page} rowsPerPage={rowsPerPage}
          onPageChange={(_,p)=>setPage(p)} onRowsPerPageChange={(e)=>{ setRowsPerPage(+e.target.value); setPage(0); }}
          rowsPerPageOptions={[10,20,50]} />
      </Card>
      <ConfirmDialog open={!!deleteTarget} title="Delete Invoice?"
        message={`Delete invoice ${deleteTarget?.invoice_number}? This cannot be undone.`}
        onConfirm={doDelete} onCancel={()=>setDeleteTarget(null)} loading={deleting} />
    </>
  );
}
