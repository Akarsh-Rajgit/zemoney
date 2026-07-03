import { useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import { Box, Card, CardContent, TextField, Button, Typography, Link, InputAdornment, IconButton, Alert } from "@mui/material";
import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import { useAuth } from "@/hooks/useAuth";

export default function LoginPage() {
  const { login, loading, error } = useAuth();
  const [form, setForm] = useState({ email:"", password:"" });
  const [showPwd, setShowPwd] = useState(false);
  const set = (k) => (e) => setForm(p=>({...p,[k]:e.target.value}));

  return (
    <Box sx={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center",
        bgcolor:"background.default", p:2 }}>
      <Card sx={{ width:"100%", maxWidth:420 }}>
        <CardContent sx={{ p:4 }}>
          <Box sx={{ textAlign:"center", mb:4 }}>
            <Box sx={{ width:48, height:48, borderRadius:1.5, bgcolor:"primary.main",
                display:"inline-flex", alignItems:"center", justifyContent:"center", mb:2 }}>
              <Typography sx={{ color:"#fff", fontWeight:800, fontSize:22 }}>Z</Typography>
            </Box>
            <Typography variant="h5" fontWeight={700}>Welcome to ZeMoney</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt:.5 }}>Sign in to your account</Typography>
          </Box>

          {error && <Alert severity="error" sx={{ mb:2 }}>{error}</Alert>}

          <Box component="form" onSubmit={(e)=>{ e.preventDefault(); login(form.email, form.password); }}>
            <TextField fullWidth label="Email" type="email" value={form.email} onChange={set("email")}
              required sx={{ mb:2 }} autoFocus />
            <TextField fullWidth label="Password" type={showPwd?"text":"password"}
              value={form.password} onChange={set("password")} required sx={{ mb:1 }}
              InputProps={{ endAdornment:(
                <InputAdornment position="end">
                  <IconButton onClick={()=>setShowPwd(p=>!p)} edge="end">
                    {showPwd?<VisibilityOffIcon />:<VisibilityIcon />}
                  </IconButton>
                </InputAdornment>
              )}} />
            <Box sx={{ textAlign:"right", mb:3 }}>
              <Link component={RouterLink} to="/forgot-password" variant="body2">Forgot password?</Link>
            </Box>
            <Button fullWidth variant="contained" type="submit" size="large" disabled={loading}>
              {loading ? "Signing in…" : "Sign In"}
            </Button>
          </Box>

          <Typography variant="body2" textAlign="center" sx={{ mt:3 }}>
            New to ZeMoney?{" "}
            <Link component={RouterLink} to="/register">Create an account</Link>
          </Typography>
        </CardContent>
      </Card>
    </Box>
  );
}
