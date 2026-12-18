import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Box, Button, CircularProgress, Paper, Typography } from '@mui/material';
import BuildCircleOutlinedIcon from '@mui/icons-material/BuildCircleOutlined';
import { API_BASE_URL } from '../../services/api/apiConstants';

const HEALTH_URL = `${new URL(API_BASE_URL).origin}/health`;
const TIMEOUT_MS = 8000;
const ATTEMPTS = 2;

type Status = 'checking' | 'up' | 'down';

async function isBackendUp(): Promise<boolean> {
  for (let i = 0; i < ATTEMPTS; i++) {
    try {
      const res = await fetch(HEALTH_URL, {
        cache: 'no-store',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.ok) return true;
    } catch {
      // red caída, CORS sin respuesta del backend o timeout
    }
    if (i < ATTEMPTS - 1) await new Promise((r) => setTimeout(r, 1500));
  }
  return false;
}

/**
 * Verifica que el backend responda antes de mostrar la app.
 * Si no responde, muestra una pantalla de mantenimiento en lugar del login.
 */
export function BackendStatusGate({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('checking');

  const check = useCallback(async () => {
    setStatus('checking');
    setStatus((await isBackendUp()) ? 'up' : 'down');
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  if (status === 'up') return <>{children}</>;

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: 'background.default',
        p: 2,
      }}
    >
      {status === 'checking' ? (
        <CircularProgress />
      ) : (
        <Paper sx={{ p: { xs: 4, sm: 6 }, maxWidth: 480, textAlign: 'center' }}>
          <BuildCircleOutlinedIcon sx={{ fontSize: 64, color: 'warning.main', mb: 2 }} />
          <Typography variant="h5" component="h1" gutterBottom fontWeight={600}>
            Servicio no disponible
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 4 }}>
            CustomerMX no está disponible en este momento. Por favor, inténtalo más tarde.
          </Typography>
          <Button variant="contained" onClick={check}>
            Reintentar
          </Button>
        </Paper>
      )}
    </Box>
  );
}
