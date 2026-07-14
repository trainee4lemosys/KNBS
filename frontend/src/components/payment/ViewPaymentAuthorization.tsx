'use client'

import React, { useState, useEffect } from 'react'
import {
  Box, Paper, Typography, Table, TableBody, TableCell,
  TableHead, TableRow, Button, CircularProgress, Chip, Alert, Snackbar,
  Breadcrumbs, Divider, Grid,
} from '@mui/material'
import axios from 'axios'
import NavigateNextIcon from '@mui/icons-material/NavigateNext'
import Link from '@mui/material/Link'
import Sidebar from '../main/Sidebar'
import Header from '../main/Header'
import { useParams, useRouter } from 'next/navigation'
import { getLoggedInUser, getPaymentPermissions } from './Paymentpermissions'

const API_BASE_URL  = process.env.NEXT_PUBLIC_API_URL
const SAGE_API_BASE = 'http://172.16.35.136:5000/freedom.core/KNBS-1/SDK/Rest'

const STATUS_COLORS: Record<string, { bg: string; color: string }> = {
  Draft:           { bg: '#FFF3E0', color: '#F97316' },
  Submitted:       { bg: '#E3F2FD', color: '#1565C0' },
  FinanceApproved: { bg: '#E8F5E9', color: '#2E7D32' },
  Completed:       { bg: '#F3E5F5', color: '#6A1B9A' },
  Cancelled:       { bg: '#FFEBEE', color: '#C62828' },
}

// ─── Sage date helper ─────────────────────────────────────────────────────────
const toSageDate = (date: Date = new Date()) => `/Date(${date.getTime()})/`

// ─── Read-only field ──────────────────────────────────────────────────────────
const ReadField = ({ label, value }: { label: string; value?: string | number }) => (
  <Box>
    <Typography variant="caption" sx={{ color: '#9CA3AF', fontWeight: 500, textTransform: 'uppercase', letterSpacing: 0.5 }}>
      {label}
    </Typography>
    <Typography variant="body2" sx={{ mt: 0.3, fontWeight: 500, color: value ? '#111827' : '#9CA3AF' }}>
      {value || '—'}
    </Typography>
  </Box>
)

export default function ViewPaymentPage() {
  const { id }  = useParams()
  const router  = useRouter()

  const [selectedMenu,  setSelectedMenu]  = useState('Payment Authorization')
  const [data,          setData]          = useState<any>(null)
  const [loading,       setLoading]       = useState(true)
  const [actionLoading, setActionLoading] = useState(false)
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' | 'warning' | 'info' }>({
    open: false, message: '', severity: 'success',
  })

  const user  = getLoggedInUser()
  const perms = getPaymentPermissions(user)

  // ── Fetch payment ─────────────────────────────────────────────────────────
  const fetchPayment = async () => {
    try {
      setLoading(true)
      const res    = await fetch(`${API_BASE_URL}/payment/payment-authorization/${id}/`)
      const result = await res.json()
      if (res.ok) setData(result)
      else console.error('Fetch error:', result)
    } catch (e) {
      console.error('Failed to fetch payment:', e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { if (id) fetchPayment() }, [id])

  // ── Update status via PATCH ───────────────────────────────────────────────
  const updateStatus = async (newStatus: string) => {
    setActionLoading(true)
    try {
      const res    = await fetch(
        `${API_BASE_URL}/payment/payment-authorization/${id}/`,
        {
          method:  'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body:    JSON.stringify({ status: newStatus }),
        }
      )
      const result = await res.json()
      if (res.ok) {
        setSnackbar({ open: true, message: `Status updated to: ${newStatus}`, severity: 'success' })
        await fetchPayment()
      } else {
        setSnackbar({ open: true, message: 'Update failed: ' + JSON.stringify(result), severity: 'error' })
      }
    } catch (e) {
      setSnackbar({ open: true, message: 'Server error. Please try again.', severity: 'error' })
    } finally {
      setActionLoading(false)
    }
  }
  const handleProcess = async () => {
    if (!window.confirm('Process this payment? Will post to Sage and mark as Completed.')) return
    setActionLoading(true)
  
    const lines     = data?.lines || []
    const paymentNo = data?.payment_number || String(data?.id)
    const dateMs    = toSageDate()
    const sageErrors: string[] = []
  
    // ✅ axios se Sage call — timeout ke saath
    for (const line of lines) {
      const reference = `${line.request_no}-${line.request_line}-${paymentNo}`
      try {
        await axios.post(
          `${SAGE_API_BASE}/CustomerTransactionPost`,
          {
            CustomerTransactionPost: {
              Date:            dateMs,
              CustomerCode:    line.debtor_code,
              Reference:       reference,
              TransactionCode: 'IMPREST',
              Amount:          Number(line.amount).toFixed(2),
            },
          },
          { timeout: 8000 }
        )
      } catch (err: any) {
        console.warn(`Sage error for line ${line.request_line}:`, err?.message)
        sageErrors.push(`Line ${line.request_line}: ${err?.message || 'Network error'}`)
      }
    }
  
    // Backend process endpoint
    try {
      const res    = await fetch(
        `${API_BASE_URL}/payment/payment-authorization/${id}/process/`,
        { method: 'POST' }
      )
      const result = await res.json()
  
      if (res.ok) {
        setSnackbar({
          open:     true,
          message:  sageErrors.length > 0
            ? `Payment processed. ${sageErrors.length} Sage posting(s) failed — check manually.`
            : 'Payment processed and posted to Sage successfully!',
          severity: sageErrors.length > 0 ? 'warning' : 'success',
        })
        await fetchPayment()
      } else {
        setSnackbar({ open: true, message: 'Process failed: ' + JSON.stringify(result), severity: 'error' })
      }
    } catch (e) {
      setSnackbar({ open: true, message: 'Server error. Please try again.', severity: 'error' })
    } finally {
      setActionLoading(false)
    }
  }

  // ── Action buttons based on status + role ─────────────────────────────────
  const renderButtons = () => {
    if (!data) return null
    const s = data.status

    return (
      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>

        {/* Submit — Draft → Submitted */}
        {s === 'Draft' && perms.canSubmit && (
          <Button
            variant="contained" disabled={actionLoading}
            sx={{ bgcolor: '#1565C0', '&:hover': { bgcolor: '#0d47a1' }, textTransform: 'none' }}
            onClick={() => { if (window.confirm('Submit this payment?')) updateStatus('Submitted') }}
          >
            Submit
          </Button>
        )}

        {/* Approve — Submitted → FinanceApproved */}
        {s === 'Submitted' && perms.canApprove && (
          <Button
            variant="contained" disabled={actionLoading}
            sx={{ bgcolor: '#2E7D32', '&:hover': { bgcolor: '#1b5e20' }, textTransform: 'none' }}
            onClick={() => { if (window.confirm('Approve this payment?')) updateStatus('FinanceApproved') }}
          >
            Approve
          </Button>
        )}

        {/* Process — FinanceApproved → Completed + Sage posting */}
        {s === 'FinanceApproved' && perms.canProcess && (
          <Button
            variant="contained" disabled={actionLoading}
            sx={{ bgcolor: '#6A1B9A', '&:hover': { bgcolor: '#4a148c' }, textTransform: 'none' }}
            onClick={handleProcess}
          >
            Process & Complete
          </Button>
        )}

        {/* Cancel — Draft or Submitted only */}
        {(s === 'Draft' || s === 'Submitted') && perms.canCancel && (
          <Button
            variant="outlined" color="error" disabled={actionLoading}
            sx={{ textTransform: 'none' }}
            onClick={() => { if (window.confirm('Cancel this payment?')) updateStatus('Cancelled') }}
          >
            Cancel
          </Button>
        )}

        {actionLoading && <CircularProgress size={22} sx={{ color: '#F97316' }} />}
      </Box>
    )
  }

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <CircularProgress />
      </Box>
    )
  }

  if (!data) return null

  const chip       = STATUS_COLORS[data.status] || { bg: '#F5F5F5', color: '#333' }
  const totalAmt   = data.lines?.reduce((s: number, l: any) => s + Number(l.amount || 0), 0) || 0
  const fmt        = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

  return (
    <Box sx={{ display: 'flex', height: '100vh', bgcolor: '#F5F7FA', overflow: 'hidden' }}>
      <Sidebar selectedMenu={selectedMenu} onMenuSelect={setSelectedMenu} />

      <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <Header />

        <Box sx={{ flexGrow: 1, overflow: 'auto', p: 3 }}>
          <Breadcrumbs separator={<NavigateNextIcon fontSize="small" />} sx={{ mb: 2 }}>
            <Link
              underline="hover"
              onClick={() => router.push('/payament/payment_authorization')}
              sx={{ fontSize: '0.875rem', color: '#6B7280', cursor: 'pointer' }}
            >
              Payment Authorization
            </Link>
            <Typography sx={{ fontSize: '0.875rem', color: '#111827', fontWeight: 500 }}>
              View Payment
            </Typography>
          </Breadcrumbs>

          <Paper sx={{ borderRadius: 2, overflow: 'hidden' }}>

            {/* ── Gradient Header ── */}
            <Box sx={{
              background: 'linear-gradient(90deg, #F97316 0%, #000000 100%)',
              p: 3,
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            }}>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 700, color: 'white' }}>
                  Payment Authorization
                </Typography>
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.85)' }}>
                  Payment No: {data.payment_number}
                  &nbsp;·&nbsp;
                  {new Date(data.created_at).toLocaleDateString('en-GB', {
                    day: '2-digit', month: 'short', year: 'numeric',
                  })}
                </Typography>
              </Box>
              <Chip
                label={data.status}
                sx={{ bgcolor: chip.bg, color: chip.color, fontWeight: 600, fontSize: '0.8rem', border: `1px solid ${chip.color}40` }}
              />
            </Box>

            <Box sx={{ p: 4 }}>

              {/* ── Summary card ── */}
              <Box
                sx={{
                  p: 2, mb: 4, borderRadius: 2, border: '1px solid #E5E7EB',
                  bgcolor: 'white', display: 'inline-flex', gap: 5,
                }}
              >
                <Box sx={{ textAlign: 'center' }}>
                  <Typography variant="caption" sx={{ color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    Total Lines
                  </Typography>
                  <Typography variant="h6" sx={{ fontWeight: 700, color: '#111827' }}>
                    {data.lines?.length || 0}
                  </Typography>
                </Box>
                <Box sx={{ textAlign: 'center' }}>
                  <Typography variant="caption" sx={{ color: '#9CA3AF', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    Total Amount
                  </Typography>
                  <Typography variant="h6" sx={{ fontWeight: 700, color: '#F97316' }}>
                    {fmt(totalAmt)}
                  </Typography>
                </Box>
              </Box>

              {/* ── Payment Info ── */}
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 2, color: '#374151' }}>
                Payment Information
              </Typography>

              <Grid container spacing={3} mb={4}>
                <Grid item xs={12} sm={6} md={3}>
                  <ReadField label="Payment No" value={data.payment_number} />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <ReadField label="Bank" value={data.bank_description || data.bank_in_sage} />
                </Grid>
                <Grid item xs={12} sm={6} md={3}>
                  <ReadField
                    label="Created Date"
                    value={new Date(data.created_at).toLocaleDateString('en-GB', {
                      day: '2-digit', month: 'short', year: 'numeric',
                    })}
                  />
                </Grid>
                {/* <Grid item xs={12} sm={6} md={3}>
                  <ReadField label="Created By" value={data.created_by_name} />
                </Grid> */}
              </Grid>

              <Divider sx={{ mb: 3 }} />

              {/* ── Payment Lines ── */}
              <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 2, color: '#374151' }}>
                Payment Lines
              </Typography>

              <Box sx={{ overflowX: 'auto', border: '1px solid #E5E7EB', borderRadius: 2, mb: 4 }}>
                <Table size="small" sx={{ minWidth: 900 }}>
                  <TableHead sx={{ bgcolor: '#F9FAFB' }}>
                    <TableRow>
                      {['Sl.', 'Debtor Code', 'Debtor Name', 'GL Account', 'Account Name', 'Amount', 'Request No', 'Request Line']
                        .map((h) => <TableCell key={h} sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{h}</TableCell>)}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {data.lines?.map((line: any, i: number) => (
                      <TableRow key={i} hover>
                        <TableCell>{i + 1}</TableCell>
                        <TableCell>{line.debtor_code || '—'}</TableCell>
                        <TableCell>{line.debtor_name || '—'}</TableCell>
                        <TableCell>{line.gl_account  || '—'}</TableCell>
                        <TableCell>{line.account_name || '—'}</TableCell>
                        <TableCell sx={{ fontWeight: 600 }}>{fmt(Number(line.amount || 0))}</TableCell>
                        <TableCell>{line.request_no   || '—'}</TableCell>
                        <TableCell>{line.request_line || '—'}</TableCell>
                      </TableRow>
                    ))}

                    {/* Total row */}
                    <TableRow sx={{ bgcolor: '#F9FAFB' }}>
                      <TableCell colSpan={5} sx={{ fontWeight: 700, color: '#374151' }}>Total</TableCell>
                      <TableCell sx={{ fontWeight: 700, color: '#F97316' }}>{fmt(totalAmt)}</TableCell>
                      <TableCell colSpan={2} />
                    </TableRow>
                  </TableBody>
                </Table>
              </Box>

              {/* ── Footer ── */}
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
                <Button variant="outlined" onClick={() => router.push('/payament/payment_authorization')} sx={{ textTransform: 'none' }}>
                  Back to List
                </Button>
                {renderButtons()}
              </Box>

            </Box>
          </Paper>
        </Box>
      </Box>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={5000}
        onClose={() => setSnackbar((p) => ({ ...p, open: false }))}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Alert severity={snackbar.severity} sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  )
}