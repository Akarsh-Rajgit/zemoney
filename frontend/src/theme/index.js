import { createTheme } from "@mui/material/styles";

const typography = {
  fontFamily: "'Inter','Roboto',sans-serif",
  h4:{fontWeight:600},h5:{fontWeight:600},h6:{fontWeight:600},
  subtitle1:{fontWeight:500},button:{textTransform:"none",fontWeight:500},
};

export const lightTheme = createTheme({
  palette:{
    mode:"light",
    primary:{main:"#1565C0",light:"#5E92F3",dark:"#003c8f"},
    secondary:{main:"#00897B",light:"#4EBAAA",dark:"#005B4F"},
    background:{default:"#F5F7FA",paper:"#FFFFFF"},
  },
  typography,
  shape:{borderRadius:8},
  components:{
    MuiButton:{styleOverrides:{root:{borderRadius:6,textTransform:"none"},
      containedPrimary:{boxShadow:"0 2px 8px rgba(21,101,192,.3)"}}},
    MuiCard:{styleOverrides:{root:{boxShadow:"0 1px 4px rgba(0,0,0,.08)",border:"1px solid rgba(0,0,0,.06)"}}},
    MuiDataGrid:{styleOverrides:{root:{border:"none","& .MuiDataGrid-columnHeaders":{backgroundColor:"#F8FAFF"}}}},
  },
});

export const darkTheme = createTheme({
  palette:{
    mode:"dark",
    primary:{main:"#5E92F3",light:"#90CAF9",dark:"#1565C0"},
    secondary:{main:"#4EBAAA"},
    background:{default:"#0A1929",paper:"#132F4C"},
  },
  typography,
  shape:{borderRadius:8},
  components:{
    MuiButton:{styleOverrides:{root:{borderRadius:6,textTransform:"none"}}},
    MuiCard:{styleOverrides:{root:{boxShadow:"0 1px 4px rgba(0,0,0,.4)",border:"1px solid rgba(255,255,255,.08)"}}},
  },
});
