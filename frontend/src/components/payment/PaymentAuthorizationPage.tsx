'use client'

import React, { useState, useEffect } from 'react'
import { useMemo } from 'react'
import {
  Box, Paper, Typography, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Button, TextField,
  MenuItem, Chip, IconButton, Menu,
  MenuItem as MenuItemComponent,
  CircularProgress,
} from '@mui/material'
import {
  MoreVert as MoreVertIcon,
  Visibility as ViewIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
} from '@mui/icons-material'
import Sidebar from '../main/Sidebar'
import Header from '../main/Header'
import { useRouter } from 'next/navigation'
import { getLoggedInUser, getPaymentPermissions } from './Paymentpermissions'

// ─── Constants ────────────────────────────────────────────────────────────────
const years    = ['2024', '2025', '2026']
const months   = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
]
const statuses = ['All', 'Draft', 'Submitted', 'FinanceApproved', 'Completed', 'Cancelled']

const STATUS_COLORS: Record<string, { bg: string; color: string }> = {
  Draft:           { bg: '#FFF3E0', color: '#F97316' },
  Submitted:       { bg: '#E3F2FD', color: '#1565C0' },
  FinanceApproved: { bg: '#E8F5E9', color: '#2E7D32' },
  Completed:       { bg: '#F3E5F5', color: '#6A1B9A' },
  Cancelled:       { bg: '#FFEBEE', color: '#C62828' },
}

const ApiUrl = process.env.NEXT_PUBLIC_API_URL
// ─── Component ────────────────────────────────────────────────────────────────
export default function PaymentListPage() {
  const router = useRouter()

  const [selectedMenu, setSelectedMenu] = useState('Payment Authorization')
  const [year,         setYear]         = useState('2026')
  const [month,        setMonth]        = useState('')
  const [status,       setStatus]       = useState('All')
  const [allData,      setAllData]      = useState<any[]>([])
  const [data,         setData]         = useState<any[]>([])
  const [filteredData, setFilteredData] = useState<any[]>([])
  const [loading,      setLoading]      = useState(false)
  const [anchorEl,     setAnchorEl]     = useState<null | HTMLElement>(null)
  const [selectedRow,  setSelectedRow]  = useState<any | null>(null)

  // ── Role-based permissions ────────────────────────────────────────────────
  // const user  = getLoggedInUser()
  // const perms = getPaymentPermissions(user)
  
  const [user, setUser] = useState<any>(null);

  // ── Filter logic ──────────────────────────────────────────────────────────
  const runFilters = (yr: string, mn: string, st: string, source?: any[]) => {
    let result = [...(source || allData)]

    if (yr) {
      result = result.filter((r) => new Date(r.created_at).getFullYear().toString() === yr)
    }
    if (mn) {
      const monthIndex = months.indexOf(mn)
      result = result.filter((r) => new Date(r.created_at).getMonth() === monthIndex)
    }
    if (st && st !== 'All') {
      result = result.filter((r) => r.status === st)
    }

    setFilteredData(result)
  }


  // ── Fetch all payments ────────────────────────────────────────────────────
  // useEffect(() => {
  //   const fetchPayments = async () => {
  //     try {
  //       setLoading(true)
  //       const res  = await fetch(`${ApiUrl}/payment/payment-authorization/`)
  //       const data = await res.json()
  //       console.log(data);
  //       setAllData(data)
  //       runFilters('2026', '', 'All', data)
  //     } catch (e) {
  //       console.error('Failed to fetch payments:', e)
  //     } finally {
  //       setLoading(false)
  //     }
  //   }
  //   fetchPayments()
  // }, [])

  useEffect(() => {
  const fetchPayments = async () => {
    try {
      setLoading(true);

      // Fetch all payments
      const res = await fetch(`${ApiUrl}/payment/payment-authorization/`);
      const payments = await res.json();
      console.log(payments);
      // Fetch additional details for each payment
      const enrichedPayments = await Promise.all(
        payments.map(async (payment: any) => {
          try {
           
             const requestNo = payment.lines?.[0]?.request_no;

              if (!requestNo) {
                console.warn("Missing request_no", payment);
                return payment;
              }

              const id = Number(requestNo.slice(-2));
            const detailRes = await fetch(
              `${ApiUrl}/imprest/${id}/`
            );
            const detail = await detailRes.json();
            
            console.log(detail);
            return {
              ...payment,
              user_requested_name: detail.user_requested_name,
              department_name: detail.department_name,
            };
          } catch (err) {
            console.error(
              `Failed to fetch details for request ${payment.request_no}`,
              err
            );

            return {
              ...payment,
              user_requested_name: "",
              department_name: "",
            };
          }
        })
      );

      console.log(enrichedPayments);

      setAllData(enrichedPayments);
      runFilters("2026", "", "All", enrichedPayments);
    } catch (e) {
      console.error("Failed to fetch payments:", e);
    } finally {
      setLoading(false);
    }
  };

  fetchPayments();
}, []);

  useEffect(() => {
    setUser(getLoggedInUser());
  }, []);

  const perms = useMemo(
    () => getPaymentPermissions(user),
    [user]
  );

  if (!user) {
    return null; // or a loading spinner/skeleton
  }


  

  const applyFilters = () => runFilters(year, month, status)

  const resetFilters = () => {
    setYear('2026')
    setMonth('')
    setStatus('All')
    runFilters('2026', '', 'All')
  }

  // ── Context menu handlers ─────────────────────────────────────────────────
  const handleMenuOpen  = (e: React.MouseEvent<HTMLElement>, row: any) => {
    setAnchorEl(e.currentTarget)
    setSelectedRow(row)
  }
  const handleMenuClose = () => { setAnchorEl(null); setSelectedRow(null) }

  const handleView = () => {
    if (!selectedRow) return
    router.push(`/payament/view/${selectedRow.id}`)
    handleMenuClose()
  }

  const handleEdit = () => {
    if (!selectedRow) return
    router.push(`/payament/edit/${selectedRow.id}`)
    handleMenuClose()
  }

  const handleDelete = async () => {
    if (!selectedRow) return
    if (!window.confirm(`Delete Payment No: ${selectedRow.payment_number}?`)) {
      handleMenuClose()
      return
    }
    try {
      await fetch(
        `${ApiUrl}/payment/payment-authorization/${selectedRow.id}/`,
        { method: 'DELETE' }
      )
      const updated = allData.filter((item) => item.id !== selectedRow.id)
      setAllData(updated)
      runFilters(year, month, status, updated)
    } catch (e) {
      console.error('Delete failed:', e)
    }
    handleMenuClose()
  }

  // ── Can edit: only Draft status ───────────────────────────────────────────
  const canEditRow = (row: any) => perms.canCreate && row?.status === 'Draft'
  const canDeleteRow = (row: any) => perms.canDelete && row?.status === 'Draft'

  return (
    <Box sx={{ display: 'flex', height: '100vh', overflow: 'hidden', bgcolor: '#F5F7FA' }}>
      <Sidebar selectedMenu={selectedMenu} onMenuSelect={setSelectedMenu} />

      <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <Header />

        <Box sx={{ flexGrow: 1, overflow: 'auto', p: 3 }}>
          <Paper elevation={0} sx={{ p: 3, borderRadius: 2, boxShadow: '0 4px 20px rgba(0,0,0,0.05)' }}>

            {/* ── Page Header ── */}
            <Box sx={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              mb: 3, background: 'linear-gradient(90deg, #F97316 0%, #000000 100%)',
              p: 2.5, borderRadius: 1, mx: -3, mt: -3,
            }}>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 600, color: 'white' }}>
                  Payment Authorization
                </Typography>
                <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.9)' }}>
                  {user?.name ? `Logged in as: ${user.name}` : 'Manage and process payment batches'}
                </Typography>
              </Box>

              {perms.canCreate && (
                <Button
                  variant="contained"
                  sx={{ bgcolor: 'white', color: '#1A1A1A', textTransform: 'none', fontWeight: 600, '&:hover': { bgcolor: '#F5F5F5' } }}
                  onClick={() => router.push('/payament/add')}
                >
                  Create Payment +
                </Button>
              )}
            </Box>

            {/* ── Filters ── */}
            <Box sx={{ mb: 3 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1.5 }}>Filter By</Typography>
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>

                <TextField
                  select size="small" label="Year" value={year}
                  onChange={(e) => setYear(e.target.value)} sx={{ minWidth: 140 }}
                >
                  {years.map((y) => <MenuItem key={y} value={y}>{y}</MenuItem>)}
                </TextField>

                <TextField
                  select size="small" label="Month" value={month}
                  onChange={(e) => setMonth(e.target.value)} sx={{ minWidth: 150 }}
                >
                  <MenuItem value="">All Months</MenuItem>
                  {months.map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
                </TextField>

                <TextField
                  select size="small" label="Status" value={status}
                  onChange={(e) => setStatus(e.target.value)} sx={{ minWidth: 180 }}
                >
                  {statuses.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
                </TextField>

                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Button variant="outlined" onClick={resetFilters}>Reset</Button>
                  <Button
                    variant="contained"
                    sx={{ bgcolor: '#FF6B35', '&:hover': { bgcolor: '#e55a25' } }}
                    onClick={applyFilters}
                  >
                    Search
                  </Button>
                </Box>
              </Box>

              <Typography variant="caption" sx={{ color: '#888', mt: 1, display: 'block' }}>
                Showing {filteredData.length} of {allData.length} records
              </Typography>
            </Box>

            {/* ── Table ── */}
            <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 2 }}>Dashboard</Typography>

            <TableContainer>
              <Table>
                <TableHead sx={{ bgcolor: '#F9FAFB' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>Payment No</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>User</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Department</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Bank</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Date</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Total Amount</TableCell>
                    {/* <TableCell sx={{ fontWeight: 600 }}>Created By</TableCell> */}
                    <TableCell sx={{ fontWeight: 600 }}>Status</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>Actions</TableCell>
                  </TableRow>
                </TableHead>

                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                        <CircularProgress size={24} sx={{ color: '#FF6B35' }} />
                      </TableCell>
                    </TableRow>
                  ) : filteredData.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} align="center" sx={{ py: 4, color: '#888' }}>
                        No records found for the selected filters.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredData.map((row) => {
                      const chip = STATUS_COLORS[row.status] || { bg: '#F5F5F5', color: '#333' }
                      const totalAmt = row.lines?.reduce((s: number, l: any) => s + Number(l.amount || 0), 0) || 0
                      return (
                        <TableRow key={row.id} hover>
                          <TableCell>{row.payment_number}</TableCell>
                          <TableCell>{row.user_requested_name}</TableCell>
                          <TableCell>{row.department_name}</TableCell>
                          <TableCell>{row.bank_description || '—'}</TableCell>
                          <TableCell>
                            {new Date(row.created_at).toLocaleDateString('en-GB', {
                              day: '2-digit', month: 'short', year: 'numeric',
                            })}
                          </TableCell>
                          <TableCell sx={{ fontWeight: 600 }}>
                            {totalAmt.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </TableCell>
                          {/* <TableCell>{row.created_by_name || '—'}</TableCell> */}
                          <TableCell>
                            <Chip
                              label={row.status} size="small"
                              sx={{ bgcolor: chip.bg, color: chip.color, fontWeight: 500, fontSize: '0.75rem' }}
                            />
                          </TableCell>
                          <TableCell>
                            <IconButton size="small" onClick={(e) => handleMenuOpen(e, row)}>
                              <MoreVertIcon fontSize="small" />
                            </IconButton>
                          </TableCell>
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            </TableContainer>

            {/* ── Context Menu ── */}
            <Menu anchorEl={anchorEl} open={Boolean(anchorEl)} onClose={handleMenuClose}>
              <MenuItemComponent onClick={handleView}>
                <ViewIcon sx={{ fontSize: 18, mr: 1 }} /> View
              </MenuItemComponent>

              {canEditRow(selectedRow) && (
                <MenuItemComponent onClick={handleEdit}>
                  <EditIcon sx={{ fontSize: 18, mr: 1 }} /> Edit
                </MenuItemComponent>
              )}

              {canDeleteRow(selectedRow) && (
                <MenuItemComponent onClick={handleDelete} sx={{ color: '#EF5350' }}>
                  <DeleteIcon sx={{ fontSize: 18, mr: 1 }} /> Delete
                </MenuItemComponent>
              )}
            </Menu>

          </Paper>
        </Box>
      </Box>
    </Box>
  )
}