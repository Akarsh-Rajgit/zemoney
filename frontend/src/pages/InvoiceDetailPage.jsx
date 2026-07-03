import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Card, CardContent, Grid, Typography, Box, Button, Divider, Table,
         TableHead, TableRow, TableCell, TableBody, Dialog, DialogTitle,
         DialogContent, DialogActions, TextField } from "@mui/material";
import DownloadIcon from "@mui/icons-material/Download";
import EmailIcon    from "@mui/icons-material/Email";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { invoicesAPI } from "@/services/api";
import PageHeader from "@/components/common/PageHeader";
import StatusChip from "@/components/common/StatusChip";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import { useNotify } from "@/hooks/useNotify";

export default function InvoiceDetailPage() {
  const { id }=useParams(); const navigate=useNavigate(); const notify=useNotify();
  const [inv,setInv]=useState(null); const [loading,setLoading]=useState(true);
  const [emailOpen,setEmailOpen]=useState(false); const [emailAddr,setEmailAddr]=useState(""); const [sending,setSending]=useState(false);
  const [payOpen,setPayOpen]=useState(false); const [pay,setPay]=useState({amount:"",payment_date:new Date().toISOString().split("T")[0],payment_mode:"bank_transfer",reference_number:""}); const [paying,setPaying]=useState(false);

  const load=async()=>{ try{ const {data}=await invoicesAPI.get(id); setInv(data.invoice); setEmailAddr(data.invoice.customer?.email||""); }catch(_){} finally{ setLoading(false); } };
  useEffect(()=>{ load(); },[id]);

  const downloadPDF=async()=>{
    try{
      const res=await invoicesAPI.downloadPDF(id);
      const url=URL.createObjectURL(new Blob([res.data],{type:"application/pdf"}));
      Object.assign(document.createElement("a"),{href:url,download:`Invoice-${inv.invoice_number}.pdf`}).click();
      URL.revokeObjectURL(url);
    }catch(_){ notify.error("PDF download failed"); }
  };

  const sendEmail=async()=>{
    setSending(true);
    try{ await invoicesAPI.sendEmail(id,{email:emailAddr}); notify.success("Invoice emailed!"); setEmailOpen(false); load(); }
    catch(_){ notify.error("Failed to send email"); } finally{ setSending(false); }
  };

  const recordPayment=async()=>{
    setPaying(true);
    try{ await invoicesAPI.recordPayment(id,pay); notify.success("Payment recorded!"); setPayOpen(false); load(); }
    catch(e){ notify.error(e.response?.data?.error||"Payment failed"); } finally{ setPaying(false); }
  };

  if(loading) return <LoadingSpinner fullPage />;
  if(!inv) return <Typography>Invoice not found.</Typography>;

  const fmt=(v)=>`₹${parseFloat(v||0).toLocaleString("en-IN",{minimumFractionDigits:2})}`;

  return (
    <>
      <PageHeader title={`Invoice ${inv.invoice_number}`}
        breadcrumbs={[{label:"Invoices",path:"/invoices"},{label:inv.invoice_number}]}
        action={
          <Box sx={{ display:"flex", gap:1 }}>
            <Button startIcon={<ArrowBackIcon />} onClick={()=>navigate("/invoices")}>Back</Button>
            <Button variant="outlined" startIcon={<DownloadIcon />} onClick={downloadPDF}>PDF</Button>
            <Button variant="outlined" startIcon={<EmailIcon />} onClick={()=>setEmailOpen(true)}>Email</Button>
            {["sent","partially_paid","overdue"].includes(inv.status) &&
              <Button variant="contained" onClick={()=>setPayOpen(true)}>Record Payment</Button>}
          </Box>
        } />

      <Grid container spacing={3}>
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Box sx={{ display:"flex", justifyContent:"space-between", alignItems:"center", mb:2 }}>
                <Typography variant="h6">Details</Typography>
                <StatusChip status={inv.status} />
              </Box>
              {[["Invoice #",inv.invoice_number],["Date",new Date(inv.invoice_date).toLocaleDateString("en-IN")],
                ["Due Date",new Date(inv.due_date).toLocaleDateString("en-IN")],
                ["Customer",inv.customer_name],["Place of Supply",inv.place_of_supply]].map(([k,v])=>v?(
                <Box key={k} sx={{ display:"flex", justifyContent:"space-between", mb:1 }}>
                  <Typography variant="body2" color="text.secondary">{k}</Typography>
                  <Typography variant="body2" fontWeight={500}>{v}</Typography>
                </Box>
              ):null)}
              <Divider sx={{ my:2 }} />
              {[["Subtotal",fmt(inv.subtotal)],["Discount",fmt(inv.discount_amount)],
                inv.cgst_amount>0&&["CGST",fmt(inv.cgst_amount)],
                inv.sgst_amount>0&&["SGST",fmt(inv.sgst_amount)],
                inv.igst_amount>0&&["IGST",fmt(inv.igst_amount)],
              ].filter(Boolean).map(([k,v])=>(
                <Box key={k} sx={{ display:"flex", justifyContent:"space-between", mb:.5 }}>
                  <Typography variant="body2" color="text.secondary">{k}</Typography>
                  <Typography variant="body2">{v}</Typography>
                </Box>
              ))}
              <Box sx={{ display:"flex", justifyContent:"space-between", mt:1, pt:1, borderTop:"2px solid", borderColor:"divider" }}>
                <Typography variant="subtitle1" fontWeight={700}>Total</Typography>
                <Typography variant="subtitle1" fontWeight={700} color="primary">{fmt(inv.total_amount)}</Typography>
              </Box>
              <Box sx={{ display:"flex", justifyContent:"space-between", mt:.5 }}>
                <Typography variant="body2" color="text.secondary">Paid</Typography>
                <Typography variant="body2" color="success.main">{fmt(inv.paid_amount)}</Typography>
              </Box>
              <Box sx={{ display:"flex", justifyContent:"space-between" }}>
                <Typography variant="body2" fontWeight={600}>Outstanding</Typography>
                <Typography variant="body2" fontWeight={600} color="error.main">{fmt(inv.outstanding_amount)}</Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={8}>
          <Card sx={{ mb:3 }}>
            <CardContent>
              <Typography variant="h6" mb={2}>Line Items</Typography>
              <Table size="small">
                <TableHead><TableRow>
                  {["Description","HSN/SAC","Qty","Rate","Taxable","GST%","Total"].map(h=><TableCell key={h}>{h}</TableCell>)}
                </TableRow></TableHead>
                <TableBody>
                  {inv.items.map(it=>(
                    <TableRow key={it.id}>
                      <TableCell>{it.description}</TableCell>
                      <TableCell>{it.hsn_sac_code||"—"}</TableCell>
                      <TableCell>{it.quantity} {it.unit||""}</TableCell>
                      <TableCell>{fmt(it.unit_price)}</TableCell>
                      <TableCell>{fmt(it.amount)}</TableCell>
                      <TableCell>{it.gst_rate}%</TableCell>
                      <TableCell sx={{ fontWeight:600 }}>{fmt(it.total)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {inv.payments.length>0 && (
            <Card>
              <CardContent>
                <Typography variant="h6" mb={2}>Payment History</Typography>
                <Table size="small">
                  <TableHead><TableRow>
                    {["Date","Amount","Mode","Reference"].map(h=><TableCell key={h}>{h}</TableCell>)}
                  </TableRow></TableHead>
                  <TableBody>
                    {inv.payments.map(p=>(
                      <TableRow key={p.id}>
                        <TableCell>{new Date(p.payment_date).toLocaleDateString("en-IN")}</TableCell>
                        <TableCell sx={{ fontWeight:600,color:"success.main" }}>{fmt(p.amount)}</TableCell>
                        <TableCell>{p.payment_mode?.replace("_"," ")}</TableCell>
                        <TableCell>{p.reference_number||"—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </Grid>
      </Grid>

      {/* Email dialog */}
      <Dialog open={emailOpen} onClose={()=>setEmailOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Email Invoice</DialogTitle>
        <DialogContent sx={{ pt:2 }}>
          <TextField fullWidth label="Recipient Email" type="email" value={emailAddr} onChange={(e)=>setEmailAddr(e.target.value)} />
        </DialogContent>
        <DialogActions sx={{ px:3,pb:2 }}>
          <Button onClick={()=>setEmailOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={sendEmail} disabled={sending}>{sending?"Sending…":"Send"}</Button>
        </DialogActions>
      </Dialog>

      {/* Record payment dialog */}
      <Dialog open={payOpen} onClose={()=>setPayOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Record Payment</DialogTitle>
        <DialogContent sx={{ pt:2 }}>
          <Grid container spacing={2}>
            <Grid item xs={12}><TextField fullWidth label="Amount (₹)" type="number" value={pay.amount} onChange={(e)=>setPay(p=>({...p,amount:e.target.value}))} /></Grid>
            <Grid item xs={12}><TextField fullWidth label="Payment Date" type="date" value={pay.payment_date} onChange={(e)=>setPay(p=>({...p,payment_date:e.target.value}))} InputLabelProps={{ shrink:true }} /></Grid>
            <Grid item xs={12}><TextField fullWidth label="Reference Number" value={pay.reference_number} onChange={(e)=>setPay(p=>({...p,reference_number:e.target.value}))} /></Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ px:3,pb:2 }}>
          <Button onClick={()=>setPayOpen(false)}>Cancel</Button>
          <Button variant="contained" color="success" onClick={recordPayment} disabled={paying}>{paying?"Saving…":"Record"}</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
