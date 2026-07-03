import { useEffect, useState, useCallback } from "react";
import {
  Box, Button, Card, TextField, InputAdornment, IconButton, Tooltip,
  Table, TableBody, TableCell, TableHead, TableRow, TablePagination,
  Dialog, DialogTitle, DialogContent, DialogActions, Grid,
  Select, MenuItem, FormControl, InputLabel, Typography, Chip,
} from "@mui/material";
import AddIcon       from "@mui/icons-material/Add";
import SearchIcon    from "@mui/icons-material/Search";
import CheckIcon     from "@mui/icons-material/Check";
import CloseIcon     from "@mui/icons-material/Close";
import VisibilityIcon from "@mui/icons-material/Visibility";
import DeleteIcon    from "@mui/icons-material/Delete";
import { purchaseOrdersAPI, vendorsAPI } from "@/services/api";
import PageHeader   from "@/components/common/PageHeader";
import StatusChip   from "@/components/common/StatusChip";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { useNotify } from "@/hooks/useNotify";
import { useAuth }   from "@/hooks/useAuth";

const EMPTY_ITEM = { description: "", quantity: 1, unit: "pcs", unit_price: "", gst_rate: 18 };

export default function PurchaseOrdersPage() {
  const notify = useNotify();
  const { hasPermission } = useAuth();
  const canApprove = hasPermission("purchase_orders", "approve");

  const [rows, setRows]           = useState([]);
  const [total, setTotal]         = useState(0);
  const [page, setPage]           = useState(0);
  const [perPage, setPerPage]     = useState(20);
  const [search, setSearch]       = useState("");
  const [statusFilter, setStatus] = useState("");
  const [vendors, setVendors]     = useState([]);

  // Create dialog
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm]             = useState({ vendor_id: "", po_date: new Date().toISOString().split("T")[0], expected_delivery_date: "", notes: "" });
  const [items, setItems]           = useState([{ ...EMPTY_ITEM }]);
  const [saving, setSaving]         = useState(false);

  // Detail dialog
  const [detail, setDetail]         = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);

  // Reject dialog
  const [rejectTarget, setRejectTarget] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejecting, setRejecting]       = useState(false);

  // Delete
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting]         = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await purchaseOrdersAPI.list({ page: page + 1, per_page: perPage, search, status: statusFilter || undefined });
      setRows(data.purchase_orders);
      setTotal(data.pagination.total);
    } catch (_) { notify.error("Failed to load purchase orders"); }
  }, [page, perPage, search, statusFilter]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { vendorsAPI.list({ per_page: 200 }).then(r => setVendors(r.data.vendors)).catch(() => {}); }, []);

  const setF = (k) => (e) => setForm(p => ({ ...p, [k]: e.target.value }));
  const setItem = (i, k) => (e) => setItems(p => { const n = [...p]; n[i] = { ...n[i], [k]: e.target.value }; return n; });
  const addItem    = () => setItems(p => [...p, { ...EMPTY_ITEM }]);
  const removeItem = (i) => setItems(p => p.filter((_, idx) => idx !== i));

  const openCreate = () => {
    setForm({ vendor_id: "", po_date: new Date().toISOString().split("T")[0], expected_delivery_date: "", notes: "" });
    setItems([{ ...EMPTY_ITEM }]);
    setCreateOpen(true);
  };

  const savePO = async () => {
    if (!form.vendor_id) return notify.error("Select a vendor");
    if (items.some(it => !it.description || !it.unit_price)) return notify.error("All items need description and price");
    setSaving(true);
    try {
      await purchaseOrdersAPI.create({ ...form, items });
      notify.success("Purchase order created");
      setCreateOpen(false);
      load();
    } catch (e) { notify.error(e.response?.data?.error || "Failed to create PO"); }
    finally { setSaving(false); }
  };

  const viewDetail = async (id) => {
    try { const { data } = await purchaseOrdersAPI.get(id); setDetail(data.purchase_order); setDetailOpen(true); }
    catch (_) { notify.error("Failed to load PO details"); }
  };

  const submitForApproval = async (id) => {
    try { await purchaseOrdersAPI.submit(id); notify.success("Submitted for approval"); load(); }
    catch (e) { notify.error(e.response?.data?.error || "Failed to submit"); }
  };

  const approvePO = async (id) => {
    try { await purchaseOrdersAPI.approve(id); notify.success("Purchase order approved"); load(); }
    catch (e) { notify.error(e.response?.data?.error || "Approval failed"); }
  };

  const doReject = async () => {
    setRejecting(true);
    try { await purchaseOrdersAPI.reject(rejectTarget, rejectReason); notify.success("Purchase order rejected"); setRejectTarget(null); setRejectReason(""); load(); }
    catch (_) { notify.error("Rejection failed"); } finally { setRejecting(false); }
  };

  const doDelete = async () => {
    setDeleting(true);
    try { await purchaseOrdersAPI.delete(deleteTarget.id); notify.success("PO deleted"); setDeleteTarget(null); load(); }
    catch (_) { notify.error("Delete failed"); } finally { setDeleting(false); }
  };

  const fmt = (v) => `₹${parseFloat(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;

  return (
    <>
      <PageHeader title="Purchase Orders" subtitle={`${total} total`}
        action={<Button variant="contained" startIcon={<AddIcon />} onClick={openCreate}>New PO</Button>} />

      <Card>
        <Box sx={{ p: 2, display: "flex", gap: 2, flexWrap: "wrap" }}>
          <TextField size="small" placeholder="Search PO # or vendor…" value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }}
            sx={{ width: 280 }} />
          <FormControl size="small" sx={{ minWidth: 160 }}>
            <InputLabel>Status</InputLabel>
            <Select value={statusFilter} label="Status" onChange={(e) => { setStatus(e.target.value); setPage(0); }}>
              {["","draft","pending_approval","approved","rejected","ordered","received","cancelled"].map(s =>
                <MenuItem key={s} value={s}>{s || "All"}</MenuItem>)}
            </Select>
          </FormControl>
        </Box>

        <Table size="small">
          <TableHead>
            <TableRow>
              {["PO #", "Date", "Vendor", "Total", "Status", "Actions"].map(h => <TableCell key={h}>{h}</TableCell>)}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map(po => (
              <TableRow key={po.id} hover>
                <TableCell sx={{ fontFamily: "monospace", fontSize: 12, fontWeight: 600 }}>{po.po_number}</TableCell>
                <TableCell>{new Date(po.po_date).toLocaleDateString("en-IN")}</TableCell>
                <TableCell>{po.vendor_name}</TableCell>
                <TableCell sx={{ fontWeight: 500 }}>{fmt(po.total_amount)}</TableCell>
                <TableCell><StatusChip status={po.status} /></TableCell>
                <TableCell>
                  <Tooltip title="View"><IconButton size="small" onClick={() => viewDetail(po.id)}><VisibilityIcon fontSize="small" /></IconButton></Tooltip>
                  {po.status === "draft" &&
                    <Tooltip title="Submit for approval"><IconButton size="small" color="info" onClick={() => submitForApproval(po.id)}><CheckIcon fontSize="small" /></IconButton></Tooltip>}
                  {po.status === "pending_approval" && canApprove && <>
                    <Tooltip title="Approve"><IconButton size="small" color="success" onClick={() => approvePO(po.id)}><CheckIcon fontSize="small" /></IconButton></Tooltip>
                    <Tooltip title="Reject"><IconButton size="small" color="error" onClick={() => { setRejectTarget(po.id); setRejectReason(""); }}><CloseIcon fontSize="small" /></IconButton></Tooltip>
                  </>}
                  {["draft", "rejected"].includes(po.status) &&
                    <Tooltip title="Delete"><IconButton size="small" color="error" onClick={() => setDeleteTarget(po)}><DeleteIcon fontSize="small" /></IconButton></Tooltip>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <TablePagination component="div" count={total} page={page} rowsPerPage={perPage}
          onPageChange={(_, p) => setPage(p)}
          onRowsPerPageChange={(e) => { setPerPage(+e.target.value); setPage(0); }}
          rowsPerPageOptions={[10, 20, 50]} />
      </Card>

      {/* Create PO dialog */}
      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>New Purchase Order</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid item xs={12} sm={4}>
              <FormControl fullWidth size="small" required>
                <InputLabel>Vendor</InputLabel>
                <Select value={form.vendor_id} label="Vendor" onChange={setF("vendor_id")}>
                  {vendors.map(v => <MenuItem key={v.id} value={v.id}>{v.name}</MenuItem>)}
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField fullWidth size="small" label="PO Date" type="date" value={form.po_date} onChange={setF("po_date")} InputLabelProps={{ shrink: true }} required />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField fullWidth size="small" label="Expected Delivery" type="date" value={form.expected_delivery_date} onChange={setF("expected_delivery_date")} InputLabelProps={{ shrink: true }} />
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth size="small" label="Notes" value={form.notes} onChange={setF("notes")} multiline rows={2} />
            </Grid>
          </Grid>

          <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 1 }}>
            <Typography variant="subtitle2">Line Items</Typography>
            <Button size="small" startIcon={<AddIcon />} onClick={addItem}>Add Item</Button>
          </Box>
          <Table size="small">
            <TableHead><TableRow>
              {["Description", "Qty", "Unit", "Unit Price", "GST %", "Amount", ""].map(h => <TableCell key={h}>{h}</TableCell>)}
            </TableRow></TableHead>
            <TableBody>
              {items.map((it, i) => {
                const qty = parseFloat(it.quantity) || 0;
                const price = parseFloat(it.unit_price) || 0;
                const amt = qty * price;
                return (
                  <TableRow key={i}>
                    <TableCell><TextField size="small" variant="standard" value={it.description} onChange={setItem(i, "description")} fullWidth /></TableCell>
                    <TableCell sx={{ width: 80 }}><TextField size="small" variant="standard" type="number" value={it.quantity} onChange={setItem(i, "quantity")} /></TableCell>
                    <TableCell sx={{ width: 70 }}><TextField size="small" variant="standard" value={it.unit} onChange={setItem(i, "unit")} /></TableCell>
                    <TableCell sx={{ width: 110 }}><TextField size="small" variant="standard" type="number" value={it.unit_price} onChange={setItem(i, "unit_price")} /></TableCell>
                    <TableCell sx={{ width: 80 }}>
                      <Select size="small" variant="standard" value={it.gst_rate} onChange={setItem(i, "gst_rate")}>
                        {[0,5,12,18,28].map(r => <MenuItem key={r} value={r}>{r}%</MenuItem>)}
                      </Select>
                    </TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>{fmt(amt)}</TableCell>
                    <TableCell><IconButton size="small" color="error" onClick={() => removeItem(i)} disabled={items.length === 1}><DeleteIcon fontSize="small" /></IconButton></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={savePO} disabled={saving}>{saving ? "Saving…" : "Create PO"}</Button>
        </DialogActions>
      </Dialog>

      {/* Detail dialog */}
      <Dialog open={detailOpen} onClose={() => setDetailOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle>
          {detail?.po_number}
          <StatusChip status={detail?.status} sx={{ ml: 2 }} />
        </DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          {detail && (
            <Grid container spacing={2}>
              <Grid item xs={6}><Typography variant="body2" color="text.secondary">Vendor</Typography><Typography fontWeight={500}>{detail.vendor_name}</Typography></Grid>
              <Grid item xs={6}><Typography variant="body2" color="text.secondary">PO Date</Typography><Typography fontWeight={500}>{new Date(detail.po_date).toLocaleDateString("en-IN")}</Typography></Grid>
              {detail.expected_delivery_date && <Grid item xs={6}><Typography variant="body2" color="text.secondary">Expected Delivery</Typography><Typography fontWeight={500}>{new Date(detail.expected_delivery_date).toLocaleDateString("en-IN")}</Typography></Grid>}
              {detail.notes && <Grid item xs={12}><Typography variant="body2" color="text.secondary">Notes</Typography><Typography>{detail.notes}</Typography></Grid>}
              {detail.rejection_reason && <Grid item xs={12}><Typography variant="body2" color="error">Rejection Reason: {detail.rejection_reason}</Typography></Grid>}
              <Grid item xs={12}>
                <Table size="small">
                  <TableHead><TableRow>{["Description","Qty","Unit","Unit Price","GST%","Amount"].map(h=><TableCell key={h}>{h}</TableCell>)}</TableRow></TableHead>
                  <TableBody>
                    {detail.items?.map(it=>(
                      <TableRow key={it.id}>
                        <TableCell>{it.description}</TableCell>
                        <TableCell>{it.quantity} {it.unit||""}</TableCell>
                        <TableCell>{it.unit||""}</TableCell>
                        <TableCell>{fmt(it.unit_price)}</TableCell>
                        <TableCell>{it.gst_rate}%</TableCell>
                        <TableCell sx={{fontWeight:600}}>{fmt(it.amount)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <Box sx={{ mt:2, textAlign:"right" }}>
                  <Typography variant="body2">Subtotal: {fmt(detail.subtotal)}</Typography>
                  <Typography variant="body2">Tax: {fmt(detail.tax_amount)}</Typography>
                  <Typography variant="subtitle1" fontWeight={700} color="primary">Total: {fmt(detail.total_amount)}</Typography>
                </Box>
              </Grid>
            </Grid>
          )}
        </DialogContent>
        <DialogActions sx={{ px:3, pb:2 }}>
          <Button onClick={()=>setDetailOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Reject dialog */}
      <Dialog open={!!rejectTarget} onClose={() => setRejectTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Reject Purchase Order</DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <TextField fullWidth label="Reason for rejection" value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)} multiline rows={3} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setRejectTarget(null)}>Cancel</Button>
          <Button variant="contained" color="error" onClick={doReject} disabled={rejecting || !rejectReason.trim()}>
            {rejecting ? "Rejecting…" : "Reject"}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog open={!!deleteTarget} title="Delete PO?"
        message={`Delete PO "${deleteTarget?.po_number}"? This cannot be undone.`}
        onConfirm={doDelete} onCancel={() => setDeleteTarget(null)} loading={deleting} />
    </>
  );
}
