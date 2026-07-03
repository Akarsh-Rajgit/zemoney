import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Card, CardContent, Grid, Typography, Box, Table, TableHead, TableRow, TableCell, TableBody, Button, Divider } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { customersAPI } from "@/services/api";
import PageHeader from "@/components/common/PageHeader";
import StatusChip from "@/components/common/StatusChip";
import LoadingSpinner from "@/components/common/LoadingSpinner";

export default function CustomerDetailPage() {
  const { id } = useParams(); const navigate = useNavigate();
  const [customer, setCustomer] = useState(null); const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(()=>{
    Promise.all([customersAPI.get(id), customersAPI.invoices(id)])
      .then(([c,inv])=>{ setCustomer(c.data.customer); setInvoices(inv.data.invoices); })
      .finally(()=>setLoading(false));
  },[id]);

  if(loading) return <LoadingSpinner fullPage />;
  if(!customer) return <Typography>Customer not found.</Typography>;

  const fmt = (v)=>`₹${parseFloat(v||0).toLocaleString("en-IN",{minimumFractionDigits:2})}`;

  const fields = [
    ["Email", customer.email], ["Phone", customer.phone], ["GSTIN", customer.gstin],
    ["PAN", customer.pan], ["Type", customer.customer_type?.toUpperCase()],
    ["City", customer.city], ["State", customer.state], ["Pincode", customer.pincode],
    ["Credit Limit", fmt(customer.credit_limit)], ["Outstanding", fmt(customer.outstanding_balance)],
  ];

  return (
    <>
      <PageHeader title={customer.name}
        breadcrumbs={[{label:"Customers",path:"/customers"},{label:customer.name}]}
        action={<Button startIcon={<ArrowBackIcon />} onClick={()=>navigate("/customers")}>Back</Button>} />

      <Grid container spacing={3}>
        <Grid item xs={12} md={4}>
          <Card>
            <CardContent>
              <Typography variant="h6" mb={2}>Customer Details</Typography>
              {fields.map(([k,v])=>v?(
                <Box key={k} sx={{ display:"flex", justifyContent:"space-between", mb:1 }}>
                  <Typography variant="body2" color="text.secondary">{k}</Typography>
                  <Typography variant="body2" fontWeight={500}>{v}</Typography>
                </Box>
              ):null)}
              {customer.address && <>
                <Divider sx={{ my:1 }} />
                <Typography variant="body2" color="text.secondary" mb={.5}>Address</Typography>
                <Typography variant="body2">{customer.address}</Typography>
              </>}
              {customer.notes && <>
                <Divider sx={{ my:1 }} />
                <Typography variant="body2" color="text.secondary" mb={.5}>Notes</Typography>
                <Typography variant="body2">{customer.notes}</Typography>
              </>}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={8}>
          <Card>
            <CardContent>
              <Typography variant="h6" mb={2}>Invoice History ({invoices.length})</Typography>
              <Table size="small">
                <TableHead><TableRow>
                  {["Invoice #","Date","Total","Outstanding","Status"].map(h=><TableCell key={h}>{h}</TableCell>)}
                </TableRow></TableHead>
                <TableBody>
                  {invoices.map(inv=>(
                    <TableRow key={inv.id} hover sx={{ cursor:"pointer" }} onClick={()=>navigate(`/invoices/${inv.id}`)}>
                      <TableCell sx={{ fontFamily:"monospace",fontSize:12 }}>{inv.invoice_number}</TableCell>
                      <TableCell>{new Date(inv.invoice_date).toLocaleDateString("en-IN")}</TableCell>
                      <TableCell>{fmt(inv.total_amount)}</TableCell>
                      <TableCell>{fmt(inv.outstanding_amount)}</TableCell>
                      <TableCell><StatusChip status={inv.status} /></TableCell>
                    </TableRow>
                  ))}
                  {invoices.length===0 && <TableRow><TableCell colSpan={5} align="center">
                    <Typography variant="body2" color="text.secondary">No invoices yet</Typography>
                  </TableCell></TableRow>}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </>
  );
}
