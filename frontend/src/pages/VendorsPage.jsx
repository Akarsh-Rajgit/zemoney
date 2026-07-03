import { useEffect, useState, useCallback } from "react";
import { Box, Button, Card, TextField, InputAdornment, IconButton, Tooltip,
         Table, TableBody, TableCell, TableHead, TableRow, TablePagination,
         Dialog, DialogTitle, DialogContent, DialogActions, Grid } from "@mui/material";
import AddIcon    from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import EditIcon   from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import { vendorsAPI } from "@/services/api";
import PageHeader from "@/components/common/PageHeader";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { useNotify } from "@/hooks/useNotify";

const EMPTY = { name:"",email:"",phone:"",gstin:"",pan:"",address:"",city:"",state:"",pincode:"",bank_name:"",bank_account_number:"",bank_ifsc:"",payment_terms:30,notes:"" };

export default function VendorsPage() {
  const notify = useNotify();
  const [rows,setRows]=useState([]); const [total,setTotal]=useState(0);
  const [page,setPage]=useState(0); const [rowsPerPage,setRowsPerPage]=useState(20);
  const [search,setSearch]=useState(""); const [formOpen,setFormOpen]=useState(false);
  const [editing,setEditing]=useState(null); const [form,setForm]=useState(EMPTY);
  const [saving,setSaving]=useState(false); const [deleteTarget,setDeleteTarget]=useState(null); const [deleting,setDeleting]=useState(false);

  const load=useCallback(async()=>{
    try{ const {data}=await vendorsAPI.list({page:page+1,per_page:rowsPerPage,search}); setRows(data.vendors); setTotal(data.pagination.total); }
    catch(_){ notify.error("Failed to load vendors"); }
  },[page,rowsPerPage,search]);

  useEffect(()=>{ load(); },[load]);

  const openCreate=()=>{ setEditing(null); setForm(EMPTY); setFormOpen(true); };
  const openEdit=(v)=>{ setEditing(v); setForm({...v}); setFormOpen(true); };

  const save=async()=>{
    setSaving(true);
    try{
      if(editing) await vendorsAPI.update(editing.id,form); else await vendorsAPI.create(form);
      notify.success(editing?"Vendor updated":"Vendor created"); setFormOpen(false); load();
    }catch(e){ notify.error(e.response?.data?.error||"Save failed"); }
    finally{ setSaving(false); }
  };

  const doDelete=async()=>{
    setDeleting(true);
    try{ await vendorsAPI.delete(deleteTarget.id); notify.success("Vendor deleted"); setDeleteTarget(null); load(); }
    catch(_){ notify.error("Delete failed"); } finally{ setDeleting(false); }
  };

  const set=(k)=>(e)=>setForm(p=>({...p,[k]:e.target.value}));

  return (
    <>
      <PageHeader title="Vendors" subtitle={`${total} total vendors`}
        action={<Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>Add Vendor</Button>} />
      <Card>
        <Box sx={{ p:2 }}>
          <TextField size="small" placeholder="Search vendors…" value={search}
            onChange={(e)=>{ setSearch(e.target.value); setPage(0); }}
            InputProps={{ startAdornment:<InputAdornment position="start"><SearchIcon fontSize="small"/></InputAdornment> }}
            sx={{ width:300 }} />
        </Box>
        <Table size="small">
          <TableHead><TableRow>
            {["Name","Email","Phone","GSTIN","City","Terms","Actions"].map(h=><TableCell key={h}>{h}</TableCell>)}
          </TableRow></TableHead>
          <TableBody>
            {rows.map(v=>(
              <TableRow key={v.id} hover>
                <TableCell sx={{ fontWeight:500 }}>{v.name}</TableCell>
                <TableCell>{v.email||"—"}</TableCell>
                <TableCell>{v.phone||"—"}</TableCell>
                <TableCell sx={{ fontFamily:"monospace",fontSize:12 }}>{v.gstin||"—"}</TableCell>
                <TableCell>{v.city||"—"}</TableCell>
                <TableCell>{v.payment_terms} days</TableCell>
                <TableCell>
                  <Tooltip title="Edit"><IconButton size="small" onClick={()=>openEdit(v)}><EditIcon fontSize="small"/></IconButton></Tooltip>
                  <Tooltip title="Delete"><IconButton size="small" color="error" onClick={()=>setDeleteTarget(v)}><DeleteIcon fontSize="small"/></IconButton></Tooltip>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <TablePagination component="div" count={total} page={page} rowsPerPage={rowsPerPage}
          onPageChange={(_,p)=>setPage(p)} onRowsPerPageChange={(e)=>{ setRowsPerPage(+e.target.value); setPage(0); }}
          rowsPerPageOptions={[10,20,50]} />
      </Card>

      <Dialog open={formOpen} onClose={()=>setFormOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editing?"Edit Vendor":"New Vendor"}</DialogTitle>
        <DialogContent sx={{ pt:2 }}>
          <Grid container spacing={2}>
            {[["name","Name",true],["email","Email"],["phone","Phone"],["gstin","GSTIN"],["pan","PAN"],
              ["address","Address"],["city","City"],["state","State"],["pincode","Pincode"],
              ["bank_name","Bank Name"],["bank_account_number","Account Number"],["bank_ifsc","IFSC Code"],
              ["payment_terms","Payment Terms (days)"],["notes","Notes"]].map(([k,label,req])=>(
              <Grid item xs={12} sm={k==="address"||k==="notes"?12:6} key={k}>
                <TextField fullWidth size="small" label={label} value={form[k]||""} onChange={set(k)} required={!!req}
                  type={k==="payment_terms"?"number":"text"}
                  multiline={k==="address"||k==="notes"} rows={k==="notes"?2:1} />
              </Grid>
            ))}
          </Grid>
        </DialogContent>
        <DialogActions sx={{ px:3,pb:2 }}>
          <Button onClick={()=>setFormOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={save} disabled={saving}>{saving?"Saving…":"Save"}</Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog open={!!deleteTarget} title="Delete Vendor?"
        message={`Delete "${deleteTarget?.name}"? This cannot be undone.`}
        onConfirm={doDelete} onCancel={()=>setDeleteTarget(null)} loading={deleting} />
    </>
  );
}
