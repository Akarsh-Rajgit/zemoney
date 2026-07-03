import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Box, Button, Card, CardContent, Grid, TextField, Typography,
  Select, MenuItem, FormControl, InputLabel, Divider, IconButton,
  Table, TableHead, TableRow, TableCell, TableBody, Alert, Tooltip,
} from "@mui/material";
import AddIcon    from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { invoicesAPI, customersAPI } from "@/services/api";
import PageHeader from "@/components/common/PageHeader";
import { useNotify } from "@/hooks/useNotify";

const EMPTY_ITEM = {
  description: "", hsn_sac_code: "", quantity: 1,
  unit: "pcs", unit_price: "", discount_percent: 0, gst_rate: 18,
};

const GST_RATES = [0, 5, 12, 18, 28];

function calcItem(it) {
  const qty   = parseFloat(it.quantity)   || 0;
  const price = parseFloat(it.unit_price) || 0;
  const disc  = parseFloat(it.discount_percent) || 0;
  const gst   = parseFloat(it.gst_rate)   || 0;
  const gross    = qty * price;
  const discount = (gross * disc) / 100;
  const taxable  = gross - discount;
  const tax      = (taxable * gst) / 100;
  return { gross, discount, taxable, tax, total: taxable + tax };
}

export default function CreateInvoicePage() {
  const navigate = useNavigate();
  const notify   = useNotify();

  const today = new Date().toISOString().split("T")[0];
  const due30 = new Date(Date.now() + 30 * 86400000).toISOString().split("T")[0];

  const [form, setForm] = useState({
    customer_id: "", invoice_date: today, due_date: due30,
    place_of_supply: "", notes: "", terms_and_conditions: "", status: "draft",
  });
  const [items, setItems]       = useState([{ ...EMPTY_ITEM }]);
  const [customers, setCustomers] = useState([]);
  const [saving, setSaving]     = useState(false);
  const [error, setError]       = useState("");

  useEffect(() => {
    customersAPI.list({ per_page: 200 })
      .then(r => setCustomers(r.data.customers))
      .catch(() => {});
  }, []);

  const setF = (k) => (e) => setForm(p => ({ ...p, [k]: e.target.value }));

  const setItem = (i, k) => (e) => {
    setItems(prev => {
      const next = [...prev];
      next[i] = { ...next[i], [k]: e.target.value };
      return next;
    });
  };

  const addItem    = () => setItems(p => [...p, { ...EMPTY_ITEM }]);
  const removeItem = (i) => setItems(p => p.filter((_, idx) => idx !== i));

  const totals = items.reduce(
    (acc, it) => {
      const c = calcItem(it);
      return {
        subtotal: acc.subtotal + c.gross,
        discount: acc.discount + c.discount,
        taxable:  acc.taxable  + c.taxable,
        tax:      acc.tax      + c.tax,
        total:    acc.total    + c.total,
      };
    },
    { subtotal: 0, discount: 0, taxable: 0, tax: 0, total: 0 }
  );

  const fmt = (v) => `₹${v.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const submit = async (status = "draft") => {
    setError("");
    if (!form.customer_id)      return setError("Please select a customer.");
    if (!form.invoice_date)     return setError("Invoice date is required.");
    if (!form.due_date)         return setError("Due date is required.");
    if (items.some(it => !it.description || !it.unit_price))
      return setError("All line items must have a description and unit price.");

    setSaving(true);
    try {
      await invoicesAPI.create({ ...form, status, items });
      notify.success(status === "sent" ? "Invoice created and marked as sent!" : "Invoice saved as draft.");
      navigate("/invoices");
    } catch (e) {
      setError(e.response?.data?.error || "Failed to create invoice.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader
        title="New Invoice"
        breadcrumbs={[{ label: "Invoices", path: "/invoices" }, { label: "New Invoice" }]}
        action={<Button startIcon={<ArrowBackIcon />} onClick={() => navigate("/invoices")}>Back</Button>}
      />

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <Grid container spacing={3}>
        {/* ── Left: customer + dates ─────────────────────────────────────── */}
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" mb={2}>Invoice Details</Typography>

              <FormControl fullWidth size="small" sx={{ mb: 2 }} required>
                <InputLabel>Customer</InputLabel>
                <Select value={form.customer_id} label="Customer" onChange={setF("customer_id")}>
                  {customers.map(c => (
                    <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
                  ))}
                </Select>
              </FormControl>

              <TextField fullWidth size="small" label="Invoice Date" type="date"
                value={form.invoice_date} onChange={setF("invoice_date")}
                InputLabelProps={{ shrink: true }} sx={{ mb: 2 }} required />

              <TextField fullWidth size="small" label="Due Date" type="date"
                value={form.due_date} onChange={setF("due_date")}
                InputLabelProps={{ shrink: true }} sx={{ mb: 2 }} required />

              <TextField fullWidth size="small" label="Place of Supply (state)"
                value={form.place_of_supply} onChange={setF("place_of_supply")}
                helperText="Leave blank for same-state (CGST+SGST). Enter customer state for IGST."
                sx={{ mb: 2 }} />

              <TextField fullWidth size="small" label="Notes"
                value={form.notes} onChange={setF("notes")}
                multiline rows={2} sx={{ mb: 2 }} />

              <TextField fullWidth size="small" label="Terms & Conditions"
                value={form.terms_and_conditions} onChange={setF("terms_and_conditions")}
                multiline rows={3} />
            </CardContent>
          </Card>
        </Grid>

        {/* ── Right: line items + totals ─────────────────────────────────── */}
        <Grid item xs={12} md={8}>
          <Card>
            <CardContent>
              <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 2 }}>
                <Typography variant="h6">Line Items</Typography>
                <Button size="small" startIcon={<AddIcon />} onClick={addItem}>Add Item</Button>
              </Box>

              <Box sx={{ overflowX: "auto" }}>
                <Table size="small" sx={{ minWidth: 700 }}>
                  <TableHead>
                    <TableRow>
                      {["Description","HSN/SAC","Qty","Unit","Rate (₹)","Disc %","GST %","Total",""].map(h => (
                        <TableCell key={h} sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>{h}</TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {items.map((it, i) => {
                      const c = calcItem(it);
                      return (
                        <TableRow key={i}>
                          <TableCell sx={{ minWidth: 160 }}>
                            <TextField size="small" value={it.description} onChange={setItem(i, "description")}
                              placeholder="Description" required fullWidth variant="standard" />
                          </TableCell>
                          <TableCell sx={{ minWidth: 90 }}>
                            <TextField size="small" value={it.hsn_sac_code} onChange={setItem(i, "hsn_sac_code")}
                              placeholder="HSN/SAC" fullWidth variant="standard" />
                          </TableCell>
                          <TableCell sx={{ minWidth: 70 }}>
                            <TextField size="small" type="number" value={it.quantity} onChange={setItem(i, "quantity")}
                              inputProps={{ min: 0.001, step: "any" }} fullWidth variant="standard" />
                          </TableCell>
                          <TableCell sx={{ minWidth: 70 }}>
                            <TextField size="small" value={it.unit} onChange={setItem(i, "unit")}
                              fullWidth variant="standard" />
                          </TableCell>
                          <TableCell sx={{ minWidth: 100 }}>
                            <TextField size="small" type="number" value={it.unit_price} onChange={setItem(i, "unit_price")}
                              inputProps={{ min: 0, step: "any" }} placeholder="0.00" fullWidth variant="standard" />
                          </TableCell>
                          <TableCell sx={{ minWidth: 70 }}>
                            <TextField size="small" type="number" value={it.discount_percent} onChange={setItem(i, "discount_percent")}
                              inputProps={{ min: 0, max: 100 }} fullWidth variant="standard" />
                          </TableCell>
                          <TableCell sx={{ minWidth: 80 }}>
                            <Select size="small" value={it.gst_rate} onChange={setItem(i, "gst_rate")} variant="standard" fullWidth>
                              {GST_RATES.map(r => <MenuItem key={r} value={r}>{r}%</MenuItem>)}
                            </Select>
                          </TableCell>
                          <TableCell sx={{ minWidth: 100, fontWeight: 600 }}>
                            {fmt(c.total)}
                          </TableCell>
                          <TableCell>
                            <Tooltip title="Remove">
                              <span>
                                <IconButton size="small" color="error" onClick={() => removeItem(i)}
                                  disabled={items.length === 1}>
                                  <DeleteIcon fontSize="small" />
                                </IconButton>
                              </span>
                            </Tooltip>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </Box>

              {/* Totals */}
              <Box sx={{ mt: 3, display: "flex", justifyContent: "flex-end" }}>
                <Box sx={{ minWidth: 260 }}>
                  {[
                    ["Subtotal", fmt(totals.subtotal)],
                    totals.discount > 0 && ["Discount", `−${fmt(totals.discount)}`],
                    ["Taxable Value", fmt(totals.taxable)],
                    ["GST", fmt(totals.tax)],
                  ].filter(Boolean).map(([k, v]) => (
                    <Box key={k} sx={{ display: "flex", justifyContent: "space-between", mb: 0.5 }}>
                      <Typography variant="body2" color="text.secondary">{k}</Typography>
                      <Typography variant="body2">{v}</Typography>
                    </Box>
                  ))}
                  <Divider sx={{ my: 1 }} />
                  <Box sx={{ display: "flex", justifyContent: "space-between" }}>
                    <Typography variant="subtitle1" fontWeight={700}>Total (INR)</Typography>
                    <Typography variant="subtitle1" fontWeight={700} color="primary.main">
                      {fmt(totals.total)}
                    </Typography>
                  </Box>
                </Box>
              </Box>

              {/* Actions */}
              <Box sx={{ mt: 3, display: "flex", gap: 2, justifyContent: "flex-end" }}>
                <Button variant="outlined" onClick={() => submit("draft")} disabled={saving}>
                  Save as Draft
                </Button>
                <Button variant="contained" onClick={() => submit("sent")} disabled={saving}>
                  {saving ? "Creating…" : "Create & Send"}
                </Button>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </>
  );
}
