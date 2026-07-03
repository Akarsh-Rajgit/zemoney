import { useState } from "react";
import {
  Box, Button, Card, CardContent, Grid, Typography, Tabs, Tab,
  TextField, Table, TableHead, TableRow, TableCell, TableBody,
  Alert, Divider,
} from "@mui/material";
import DownloadIcon  from "@mui/icons-material/Download";
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import { reportsAPI } from "@/services/api";
import PageHeader from "@/components/common/PageHeader";
import StatusChip from "@/components/common/StatusChip";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { useNotify } from "@/hooks/useNotify";

const today      = new Date().toISOString().split("T")[0];
const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split("T")[0];

function downloadBlob(data, filename, mime) {
  const url = URL.createObjectURL(new Blob([data], { type: mime }));
  Object.assign(document.createElement("a"), { href: url, download: filename }).click();
  URL.revokeObjectURL(url);
}

export default function ReportsPage() {
  const notify = useNotify();
  const [tab, setTab]           = useState(0);
  const [fromDate, setFromDate] = useState(monthStart);
  const [toDate, setToDate]     = useState(today);
  const [data, setData]         = useState(null);
  const [loading, setLoading]   = useState(false);
  const [exporting, setExporting] = useState("");

  const tabTypes = ["sales", "purchases", "gst"];
  const type = tabTypes[tab];

  const fetch = async () => {
    setLoading(true); setData(null);
    try {
      const params = { from_date: fromDate, to_date: toDate };
      const res = await reportsAPI[type === "gst" ? "gst" : type](params);
      setData(res.data);
    } catch (_) { notify.error("Failed to generate report"); }
    finally { setLoading(false); }
  };

  const exportExcel = async () => {
    setExporting("excel");
    try {
      const params = { from_date: fromDate, to_date: toDate };
      const res = await reportsAPI.exportExcel(type, params);
      downloadBlob(res.data, `${type}_report_${fromDate}_${toDate}.xlsx`,
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    } catch (_) { notify.error("Excel export failed"); }
    finally { setExporting(""); }
  };

  const exportPDF = async () => {
    setExporting("pdf");
    try {
      const params = { from_date: fromDate, to_date: toDate };
      const res = await reportsAPI.exportPDF(type, params);
      downloadBlob(res.data, `${type}_report_${fromDate}_${toDate}.pdf`, "application/pdf");
    } catch (_) { notify.error("PDF export failed"); }
    finally { setExporting(""); }
  };

  const fmt = (v) => `₹${parseFloat(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`;

  return (
    <>
      <PageHeader title="Reports" subtitle="Generate and export business reports" />

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Tabs value={tab} onChange={(_, v) => { setTab(v); setData(null); }} sx={{ mb: 3 }}>
            <Tab label="Sales Report" />
            <Tab label="Purchase Report" />
            <Tab label="GST Report" />
          </Tabs>

          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} sm={4}>
              <TextField fullWidth size="small" label="From Date" type="date"
                value={fromDate} onChange={(e) => setFromDate(e.target.value)}
                InputLabelProps={{ shrink: true }} />
            </Grid>
            <Grid item xs={12} sm={4}>
              <TextField fullWidth size="small" label="To Date" type="date"
                value={toDate} onChange={(e) => setToDate(e.target.value)}
                InputLabelProps={{ shrink: true }} />
            </Grid>
            <Grid item xs={12} sm={4}>
              <Button fullWidth variant="contained" onClick={fetch} disabled={loading}>
                {loading ? "Generating…" : "Generate Report"}
              </Button>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {loading && <LoadingSpinner message="Generating report…" />}

      {data && !loading && (
        <Card>
          <CardContent>
            {/* Summary */}
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 2, mb: 3 }}>
              <Box>
                <Typography variant="h6">
                  {["Sales","Purchase","GST"][tab]} Report
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  {new Date(fromDate).toLocaleDateString("en-IN", { dateStyle: "medium" })} –{" "}
                  {new Date(toDate).toLocaleDateString("en-IN",   { dateStyle: "medium" })}
                </Typography>
              </Box>
              <Box sx={{ display: "flex", gap: 1 }}>
                <Button size="small" variant="outlined" startIcon={<DownloadIcon />}
                  onClick={exportExcel} disabled={!!exporting}>
                  {exporting === "excel" ? "Exporting…" : "Excel"}
                </Button>
                <Button size="small" variant="outlined" startIcon={<PictureAsPdfIcon />}
                  onClick={exportPDF} disabled={!!exporting} color="error">
                  {exporting === "pdf" ? "Exporting…" : "PDF"}
                </Button>
              </Box>
            </Box>

            {/* Summary cards */}
            {data.summary && (
              <Grid container spacing={2} sx={{ mb: 3 }}>
                {Object.entries(data.summary).map(([k, v]) => (
                  <Grid item xs={6} sm={3} key={k}>
                    <Box sx={{ p: 2, borderRadius: 2, bgcolor: "action.hover", textAlign: "center" }}>
                      <Typography variant="h6" fontWeight={700} color="primary">
                        {k.includes("count") ? v : fmt(v)}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {k.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())}
                      </Typography>
                    </Box>
                  </Grid>
                ))}
              </Grid>
            )}

            <Divider sx={{ mb: 2 }} />

            {/* Sales table */}
            {tab === 0 && data.invoices && (
              <Table size="small">
                <TableHead><TableRow>
                  {["Invoice #","Date","Due","Customer","GSTIN","Subtotal","CGST","SGST","IGST","Total","Paid","Outstanding","Status"].map(h =>
                    <TableCell key={h} sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>{h}</TableCell>)}
                </TableRow></TableHead>
                <TableBody>
                  {data.invoices.map((inv, i) => (
                    <TableRow key={i} hover>
                      <TableCell sx={{ fontFamily: "monospace", fontSize: 12 }}>{inv.invoice_number}</TableCell>
                      <TableCell>{new Date(inv.invoice_date).toLocaleDateString("en-IN")}</TableCell>
                      <TableCell>{new Date(inv.due_date).toLocaleDateString("en-IN")}</TableCell>
                      <TableCell>{inv.customer_name}</TableCell>
                      <TableCell sx={{ fontFamily: "monospace", fontSize: 11 }}>{inv.customer_gstin || "—"}</TableCell>
                      <TableCell>{fmt(inv.subtotal)}</TableCell>
                      <TableCell>{fmt(inv.cgst)}</TableCell>
                      <TableCell>{fmt(inv.sgst)}</TableCell>
                      <TableCell>{fmt(inv.igst)}</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>{fmt(inv.total)}</TableCell>
                      <TableCell sx={{ color: "success.main" }}>{fmt(inv.paid)}</TableCell>
                      <TableCell sx={{ color: "error.main" }}>{fmt(inv.outstanding)}</TableCell>
                      <TableCell><StatusChip status={inv.status} /></TableCell>
                    </TableRow>
                  ))}
                  {data.invoices.length === 0 && (
                    <TableRow><TableCell colSpan={13} align="center">
                      <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>No invoices in this period</Typography>
                    </TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            )}

            {/* Purchase table */}
            {tab === 1 && data.purchase_orders && (
              <Table size="small">
                <TableHead><TableRow>
                  {["PO #","Date","Vendor","GSTIN","Subtotal","Tax","Total","Status"].map(h =>
                    <TableCell key={h} sx={{ fontWeight: 600 }}>{h}</TableCell>)}
                </TableRow></TableHead>
                <TableBody>
                  {data.purchase_orders.map((po, i) => (
                    <TableRow key={i} hover>
                      <TableCell sx={{ fontFamily: "monospace", fontSize: 12 }}>{po.po_number}</TableCell>
                      <TableCell>{new Date(po.po_date).toLocaleDateString("en-IN")}</TableCell>
                      <TableCell>{po.vendor_name}</TableCell>
                      <TableCell sx={{ fontFamily: "monospace", fontSize: 11 }}>{po.vendor_gstin || "—"}</TableCell>
                      <TableCell>{fmt(po.subtotal)}</TableCell>
                      <TableCell>{fmt(po.tax_amount)}</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>{fmt(po.total_amount)}</TableCell>
                      <TableCell><StatusChip status={po.status} /></TableCell>
                    </TableRow>
                  ))}
                  {data.purchase_orders.length === 0 && (
                    <TableRow><TableCell colSpan={8} align="center">
                      <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>No purchase orders in this period</Typography>
                    </TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            )}

            {/* GST table */}
            {tab === 2 && data.items && (
              <Table size="small">
                <TableHead><TableRow>
                  {["HSN/SAC Code","GST Rate","Taxable Value","Tax Amount"].map(h =>
                    <TableCell key={h} sx={{ fontWeight: 600 }}>{h}</TableCell>)}
                </TableRow></TableHead>
                <TableBody>
                  {data.items.map((it, i) => (
                    <TableRow key={i} hover>
                      <TableCell sx={{ fontFamily: "monospace" }}>{it.hsn_sac_code}</TableCell>
                      <TableCell>{it.gst_rate}%</TableCell>
                      <TableCell>{fmt(it.taxable_value)}</TableCell>
                      <TableCell sx={{ fontWeight: 600 }}>{fmt(it.tax_amount)}</TableCell>
                    </TableRow>
                  ))}
                  {data.items.length === 0 && (
                    <TableRow><TableCell colSpan={4} align="center">
                      <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>No GST data in this period</Typography>
                    </TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
}
