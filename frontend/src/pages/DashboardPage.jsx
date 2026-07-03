import { useEffect, useState } from "react";
import { Grid, Card, CardContent, Typography, Box, Chip, Divider, Table,
         TableBody, TableCell, TableHead, TableRow } from "@mui/material";
import TrendingUpIcon    from "@mui/icons-material/TrendingUp";
import ReceiptIcon       from "@mui/icons-material/Receipt";
import WarningIcon       from "@mui/icons-material/Warning";
import PeopleIcon        from "@mui/icons-material/People";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
import { dashboardAPI } from "@/services/api";
import PageHeader from "@/components/common/PageHeader";
import StatusChip from "@/components/common/StatusChip";
import LoadingSpinner from "@/components/common/LoadingSpinner";

const MONTH = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const PIE_COLORS = { draft:"#90A4AE", sent:"#42A5F5", partially_paid:"#FFA726", paid:"#66BB6A", overdue:"#EF5350", cancelled:"#BDBDBD" };

function MetricCard({ title, value, subtitle, icon, color="primary.main" }) {
  return (
    <Card>
      <CardContent sx={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between" }}>
        <Box>
          <Typography variant="body2" color="text.secondary" mb={.5}>{title}</Typography>
          <Typography variant="h5" fontWeight={700}>{value}</Typography>
          {subtitle && <Typography variant="caption" color="text.secondary">{subtitle}</Typography>}
        </Box>
        <Box sx={{ p:1.5, borderRadius:2, bgcolor:`${color}18` }}>
          <Box sx={{ color }}>{icon}</Box>
        </Box>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const [summary, setSummary]       = useState(null);
  const [revenue, setRevenue]       = useState([]);
  const [breakdown, setBreakdown]   = useState([]);
  const [customers, setCustomers]   = useState([]);
  const [dues, setDues]             = useState([]);
  const [loading, setLoading]       = useState(true);

  useEffect(()=>{
    Promise.all([
      dashboardAPI.summary(),
      dashboardAPI.monthlyRevenue(),
      dashboardAPI.invoiceBreakdown(),
      dashboardAPI.topCustomers(),
      dashboardAPI.upcomingDues(),
    ]).then(([s,r,b,c,d])=>{
      setSummary(s.data);
      setRevenue(r.data.data.map(row=>({ name:`${MONTH[row.month-1]} ${row.year}`, revenue:+row.revenue, invoiced:+row.invoiced })));
      setBreakdown(b.data.data.map(row=>({ name:row.status, value:+row.total, count:row.count })));
      setCustomers(c.data.data);
      setDues(d.data.data);
    }).finally(()=>setLoading(false));
  },[]);

  if(loading) return <LoadingSpinner fullPage />;

  const fmt = (v) => v ? `₹${parseFloat(v).toLocaleString("en-IN",{minimumFractionDigits:2})}` : "₹0.00";

  return (
    <>
      <PageHeader title="Dashboard" subtitle={`As of ${new Date().toLocaleDateString("en-IN",{dateStyle:"long"})}`} />

      <Grid container spacing={3} mb={3}>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard title="Revenue This Month" value={fmt(summary?.monthly_revenue)}
            icon={<TrendingUpIcon />} color="success.main" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard title="Outstanding" value={fmt(summary?.outstanding_amount)}
            icon={<ReceiptIcon />} color="warning.main" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard title="Overdue Invoices" value={summary?.overdue_invoices ?? 0}
            icon={<WarningIcon />} color="error.main" />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard title="Customers" value={summary?.customer_count ?? 0}
            subtitle={`${summary?.vendor_count ?? 0} vendors`}
            icon={<PeopleIcon />} color="primary.main" />
        </Grid>
      </Grid>

      <Grid container spacing={3} mb={3}>
        <Grid item xs={12} md={8}>
          <Card>
            <CardContent>
              <Typography variant="h6" mb={2}>Revenue Trend (12 months)</Typography>
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={revenue}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,.06)" />
                  <XAxis dataKey="name" tick={{ fontSize:11 }} />
                  <YAxis tick={{ fontSize:11 }} tickFormatter={v=>`₹${(v/1000).toFixed(0)}k`} />
                  <Tooltip formatter={(v)=>`₹${v.toLocaleString("en-IN")}`} />
                  <Legend />
                  <Line type="monotone" dataKey="invoiced" stroke="#1565C0" strokeWidth={2} dot={false} name="Invoiced" />
                  <Line type="monotone" dataKey="revenue"  stroke="#00897B" strokeWidth={2} dot={false} name="Collected" />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={4}>
          <Card sx={{ height:"100%" }}>
            <CardContent>
              <Typography variant="h6" mb={2}>Invoice Status</Typography>
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie data={breakdown} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label={({ name,percent })=>`${name} ${(percent*100).toFixed(0)}%`} labelLine={false}>
                    {breakdown.map((e,i)=><Cell key={i} fill={PIE_COLORS[e.name]||"#90A4AE"} />)}
                  </Pie>
                  <Tooltip formatter={(v)=>`₹${v.toLocaleString("en-IN")}`} />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" mb={2}>Top Customers</Typography>
              <Table size="small">
                <TableHead><TableRow>
                  <TableCell>Customer</TableCell>
                  <TableCell align="right">Invoiced</TableCell>
                  <TableCell align="right">Outstanding</TableCell>
                </TableRow></TableHead>
                <TableBody>
                  {customers.map(c=>(
                    <TableRow key={c.customer_id}>
                      <TableCell>{c.name}</TableCell>
                      <TableCell align="right">{fmt(c.total_invoiced)}</TableCell>
                      <TableCell align="right">{fmt(c.outstanding)}</TableCell>
                    </TableRow>
                  ))}
                  {customers.length===0 && <TableRow><TableCell colSpan={3} align="center"><Typography variant="body2" color="text.secondary">No data yet</Typography></TableCell></TableRow>}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Typography variant="h6" mb={2}>Upcoming Dues (7 days)</Typography>
              <Table size="small">
                <TableHead><TableRow>
                  <TableCell>Invoice</TableCell>
                  <TableCell>Customer</TableCell>
                  <TableCell align="right">Amount</TableCell>
                  <TableCell>Due</TableCell>
                </TableRow></TableHead>
                <TableBody>
                  {dues.map(d=>(
                    <TableRow key={d.id}>
                      <TableCell sx={{ fontFamily:"monospace", fontSize:12 }}>{d.invoice_number}</TableCell>
                      <TableCell>{d.customer_name}</TableCell>
                      <TableCell align="right">{fmt(d.outstanding_amount)}</TableCell>
                      <TableCell>
                        <Chip label={d.days_until_due===0?"Today":`${d.days_until_due}d`}
                          size="small" color={d.days_until_due<=1?"error":"warning"} />
                      </TableCell>
                    </TableRow>
                  ))}
                  {dues.length===0 && <TableRow><TableCell colSpan={4} align="center"><Typography variant="body2" color="text.secondary">No upcoming dues</Typography></TableCell></TableRow>}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </>
  );
}
