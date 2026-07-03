import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Box, Button, Card, TextField, InputAdornment, IconButton, Tooltip,
         Table, TableBody, TableCell, TableHead, TableRow, TablePagination,
         Dialog, DialogTitle, DialogContent, DialogActions, Grid } from "@mui/material";
import AddIcon    from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import EditIcon   from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { customersAPI } from "@/services/api";
import PageHeader from "@/components/common/PageHeader";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { useNotify } from "@/hooks/useNotify";

const EMPTY = { name:"", email:"", phone:"", gstin:"", pan:"", address:"", city:"", state:"", pincode:"", customer_type:"b2b", notes:"" };

export default function CustomersPage() {
  const navigate = useNavigate(); const notify = useNotify();
  const [rows, setRows] = useState([]); const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0); const [rowsPerPage, setRowsPerPage] = useState(20);
  const [search, setSearch] = useState(""); const [loading, setLoading] = useState(false);
  const [formOpen, setFormOpen] = useState(false); const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY); const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null); const [deleting, setDeleting] = useState(false);

  const load = useCallback(async()=>{
    setLoading(true);
    try { const {data}=await customersAPI.list({page:page+1,per_page:rowsPerPage,search}); setRows(data.customers); setTotal(data.pagination.total); }
    catch(_){ notify.error("Failed to load customers"); }
    finally{ setLoading(false); }
  },[page,rowsPerPage,search]);

  useEffect(()=>{ load(); },[load]);

  const openCreate = ()=>{ setEditing(null); setForm(EMPTY); setFormOpen(true); };
  const openEdit = (c)=>{ setEditing(c); setForm({...c}); setFormOpen(true); };

  const save = async()=>{
    setSaving(true);
    try {
      if(editing) await customersAPI.update(editing.id, form);
      else await customersAPI.create(form);
      notify.success(editing?"Customer updated":"Customer created");
      setFormOpen(false); load();
    } catch(e){ notify.error(e.response?.data?.error||"Save failed"); }
    finally{ setSaving(false); }
  };

  const doDelete = async()=>{
    setDeleting(true);
    try { await customersAPI.delete(deleteTarget.id); notify.success("Customer deleted"); setDeleteTarget(null); load(); }
    catch(_){ notify.error("Delete failed"); }
    finally{ setDeleting(false); }
  };

  const set = (k)=>(e)=>setForm(p=>({...p,[k]:e.target.value}));

  return (
    <>
      <PageHeader title="Customers" subtitle={`${total} total customers`}
        action={<Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>Add Customer</Button>} />

      <Card>
        <Box sx={{ p:2 }}>
          <TextField size="small" placeholder="Search by name, email, GSTIN…" value={search}
            onChange={(e)=>{ setSearch(e.target.value); setPage(0); }}
            InputProps={{ startAdornment:<InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }}
            sx={{ width:320 }} />
        </Box>
        <Table size="small">
          <TableHead><TableRow>
            {["Name","Email","Phone","GSTIN","City","Type","Actions"].map(h=><TableCell key={h}>{h}</TableCell>)}
          </TableRow></TableHead>
          <TableBody>
            {rows.map(c=>(
              <TableRow key={c.id} hover>
                <TableCell sx={{ fontWeight:500 }}>{c.name}</TableCell>
                <TableCell>{c.email||"—"}</TableCell>
                <TableCell>{c.phone||"—"}</TableCell>
                <TableCell sx={{ fontFamily:"monospace",fontSize:12 }}>{c.gstin||"—"}</TableCell>
                <TableCell>{c.city||"—"}</TableCell>
                <TableCell>{c.customer_type?.toUpperCase()}</TableCell>
                <TableCell>
                  <Tooltip title="View"><IconButton size="small" onClick={()=>navigate(`/customers/${c.id}`)}><OpenInNewIcon fontSize="small"/></IconButton></Tooltip>
                  <Tooltip title="Edit"><IconButton size="small" onClick={()=>openEdit(c)}><EditIcon fontSize="small"/></IconButton></Tooltip>
                  <Tooltip title="Delete"><IconButton size="small" color="error" onClick={()=>setDeleteTarget(c)}><DeleteIcon fontSize="small"/></IconButton></Tooltip>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <TablePagination component="div" count={total} page={page} rowsPerPage={rowsPerPage}
          onPageChange={(_,p)=>setPage(p)} onRowsPerPageChange={(e)=>{ setRowsPerPage(+e.target.value); setPage(0); }}
          rowsPerPageOptions={[10,20,50]} />
      </Card>

      {/* Create / Edit dialog */}
      <Dialog open={formOpen} onClose={()=>setFormOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editing?"Edit Customer":"New Customer"}</DialogTitle>
        <DialogContent sx={{ pt:2 }}>
          <Grid container spacing={2}>
            {[["name","Name",true],["email","Email"],["phone","Phone"],["gstin","GSTIN"],
              ["pan","PAN"],["address","Address"],["city","City"],["state","State"],
              ["pincode","Pincode"],["notes","Notes"]].map(([k,label,req])=>(
              <Grid item xs={12} sm={k==="address"||k==="notes"?12:6} key={k}>
                <TextField fullWidth size="small" label={label} value={form[k]||""} onChange={set(k)}
                  required={!!req} multiline={k==="address"||k==="notes"} rows={k==="notes"?2:1} />
              </Grid>
            ))}
          </Grid>
        </DialogContent>
        <DialogActions sx={{ px:3, pb:2 }}>
          <Button onClick={()=>setFormOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={save} disabled={saving}>{saving?"Saving…":"Save"}</Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog open={!!deleteTarget} title="Delete Customer?"
        message={`Delete "${deleteTarget?.name}"? This cannot be undone.`}
        onConfirm={doDelete} onCancel={()=>setDeleteTarget(null)} loading={deleting} />
    </>
  );
}
