'use client'

import React, { useState, useEffect } from 'react'
import {
  Box,
  Paper,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Button,
  Grid,
  Card,
  CardContent,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  CircularProgress,
} from '@mui/material'
import {
  FilterList as FilterIcon,
  Description as DocumentIcon,
  Payment as PaymentIcon,
  ChevronRight as ChevronRightIcon,
} from '@mui/icons-material'
import Sidebar from '../main/Sidebar'
import Header from '../main/Header'
import { useRouter } from 'next/navigation'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL

interface Department {
  id: number;
  department_name: string;
}

// ─── Status config ────────────────────────────────────────────────────────────
const statusColors: Record<string, string> = {
  // Imprest statuses
  Draft:           '#6B7280',
  Pending_HOD:     '#5B7FFF',
  HODApproved:     '#FFA726',
  Pending_Finance: '#5B7FFF',
  FinanceApproved: '#4CAF50',
  Rejected:        '#EF5350',
  Surrendered:     '#FFA726',
  FMApproved:      '#1976D2',
  Completed:       '#4CAF50',
}

const PENDING_STATUSES  = ['Draft', 'Pending_HOD', 'HODApproved', 'Pending_Finance', 'Submitted']
const APPROVED_STATUSES = ['FinanceApproved', 'FMApproved', 'Completed']
const REJECTED_STATUSES = ['Rejected']
const ONHOLD_STATUSES   = ['Surrendered']


const years       = ['2024', '2025', '2026']
const months      = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
]

// ─── Helpers ──────────────────────────────────────────────────────────────────
const getStatusLabel = (status: string) => {
  const map: Record<string, string> = {
    Draft:           'Draft',
    Pending_HOD:     'Pending HOD',
    HODApproved:     'HOD Approved',
    Pending_Finance: 'Pending Finance',
    FinanceApproved: 'Finance Approved',
    Rejected:        'Rejected',
    Surrendered:     'Surrendered',
    FMApproved:      'FM Approved',
    Completed:       'Completed',
    Submitted:       'Submitted',
  }
  return map[status] || status
}

const getStatusChip = (status: string) => (
  <Chip
    label={getStatusLabel(status)}
    size="small"
    sx={{
      backgroundColor: `${statusColors[status] || '#6B7280'}20`,
      color: statusColors[status] || '#6B7280',
      fontWeight: 500,
      fontSize: '0.75rem',
      height: '24px',
    }}
  />
)

const fmtDate = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('en-GB', {
    day: '2-digit', month: '2-digit', year: '2-digit',
  })

const fmtAmount = (amt: number) =>
  amt.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

// ─── Component ────────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const router = useRouter()

  const [selectedMenu, setSelectedMenu] = useState('Dashboard')
  const [filterOpen,   setFilterOpen]   = useState(false)
  const [selectedDept, setSelectedDept] = useState('')
  const [selectedYear, setSelectedYear] = useState('')
  const [selectedMonth,setSelectedMonth]= useState('')

  const [allImprests,  setAllImprests]  = useState<any[]>([])
  const [loading,      setLoading]      = useState(true)
  const [loggedInUser, setLoggedInUser] = useState<any>(null)

  const [departments, setDepartments] = useState<Department[]>([]);

  useEffect(() => {
      fetch(`${API_BASE_URL}/department/departments/`)
        .then(r=>r.json())
        .then(setDepartments);
  },[]);

  // ── Load user ──────────────────────────────────────────────────────────────
  useEffect(() => {
    const storedUser = localStorage.getItem('user')
    if (storedUser) {
      const user = JSON.parse(storedUser)
      setLoggedInUser({
        user_id:       user.id,
        department_id: user.department_id || user.department,
        department:    user.department,
        name:          user.user_name,
        email:         user.user_email,
        individual_role: user.individual_role,
        department_role: user.department_role,
        role:          user.role || 'user',
      })
    }
  }, [])

  // ── Fetch imprests ─────────────────────────────────────────────────────────
  useEffect(() => {
    const fetchImprests = async () => {
      try {
        setLoading(true)
        const res  = await fetch(`${API_BASE_URL}/imprest/`)
        const data = await res.json()
        console.log(data);
        setAllImprests(Array.isArray(data) ? data : [])
      } catch (e) {
        console.error('Failed to fetch imprests:', e)
      } finally {
        setLoading(false)
      }
    }
    fetchImprests()
  }, [])

  // ── Filter helpers ─────────────────────────────────────────────────────────
  const applyDateFilter = (data: any[]) => {
    let result = [...data]
    if (selectedYear) {
      result = result.filter(
        (r) => new Date(r.created_on).getFullYear().toString() === selectedYear
      )
    }
    if (selectedMonth) {
      const monthIndex = months.indexOf(selectedMonth)
      result = result.filter(
        (r) => new Date(r.created_on).getMonth() === monthIndex
      )
    }
    if (selectedDept) {
      result = result.filter(
        (r) => r.department_name?.toLowerCase().includes(selectedDept.toLowerCase())
      )
    }
    return result
  }

  // ── Derived data ───────────────────────────────────────────────────────────
  const filtered = applyDateFilter(allImprests)

  // My Pending — logged-in user ke imprests jo pending hain
  const myPending = loggedInUser
    ? filtered
        .filter(
          (r) =>
            r.user_requested === loggedInUser.user_id &&
            PENDING_STATUSES.includes(r.status)
        )
        .slice(0, 5)
    : []

  // Department Pending — same department ke pending imprests
  const deptPending = loggedInUser
    ? filtered
        .filter(
          (r) =>
            r.department === loggedInUser.department_id &&
            PENDING_STATUSES.includes(r.status)
        )
        .slice(0, 5)
    : []

  // Donut chart counts — from all imprests (no date filter for chart)
  const chartData = {
    approved: allImprests.filter((r) => APPROVED_STATUSES.includes(r.status)).length,
    pending:  allImprests.filter((r) => PENDING_STATUSES.includes(r.status)).length,
    onHold:   allImprests.filter((r) => ONHOLD_STATUSES.includes(r.status)).length,
    rejected: allImprests.filter((r) => REJECTED_STATUSES.includes(r.status)).length,
  }
  const total = chartData.approved + chartData.pending + chartData.onHold + chartData.rejected || 1

  // Donut SVG math
  const CIRCUMFERENCE = 2 * Math.PI * 60 // r=60 → ~377
  const approvedDash  = (chartData.approved / total) * CIRCUMFERENCE
  const pendingDash   = (chartData.pending  / total) * CIRCUMFERENCE
  const onHoldDash    = (chartData.onHold   / total) * CIRCUMFERENCE
  const rejectedDash  = (chartData.rejected / total) * CIRCUMFERENCE

  // ── Filter dialog ──────────────────────────────────────────────────────────
  const handleSearch = () => setFilterOpen(false)

  const handleCancel = () => {
    setSelectedDept('')
    setSelectedYear('')
    setSelectedMonth('')
    setFilterOpen(false)
  }

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <Box sx={{ display: 'flex', height: '100vh', overflow: 'hidden', bgcolor: '#F5F7FA' }}>
      <Sidebar selectedMenu={selectedMenu} onMenuSelect={setSelectedMenu} />

      <Box sx={{ flexGrow: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <Header />

        <Box sx={{
          flexGrow: 1, overflow: 'auto',
          '&::-webkit-scrollbar': { width: '8px' },
          '&::-webkit-scrollbar-track': { background: '#f1f1f1' },
          '&::-webkit-scrollbar-thumb': { background: '#888', borderRadius: '4px' },
          '&::-webkit-scrollbar-thumb:hover': { background: '#555' },
        }}>
          <Box sx={{ p: 3, minHeight: '100%' }}>

            {loading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
                <CircularProgress sx={{ color: '#FF6B35' }} />
              </Box>
            ) : (
              <Grid container spacing={3}>

                {/* ── Left Side ── */}
                <Grid item xs={12} lg={8}>

                  {/* My Pending Approvals */}
                  <Paper elevation={0} sx={{ mb: 3, borderRadius: 2, overflow: 'hidden' }}>
                    <Box sx={{ p: 2.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '1.125rem' }}>
                        My Pending Approvals
                        <Chip
                          label={myPending.length}
                          size="small"
                          sx={{ ml: 1, bgcolor: '#FFF3E0', color: '#FF6B35', fontWeight: 700, fontSize: '0.75rem' }}
                        />
                      </Typography>
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <Button
                          size="small"
                          startIcon={<FilterIcon sx={{ fontSize: '16px !important' }} />}
                          onClick={() => setFilterOpen(true)}
                          sx={{ textTransform: 'none', fontSize: '0.875rem', color: '#6B7280' }}
                        >
                          Filter
                        </Button>
                        <Button
                          size="small"
                          sx={{ textTransform: 'none', fontSize: '0.875rem', color: '#6B7280' }}
                          onClick={() => router.push('/imprest')}
                        >
                          View all
                        </Button>
                      </Box>
                    </Box>
                    <TableContainer>
                      <Table>
                        <TableHead sx={{ bgcolor: '#F9FAFB' }}>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 600, color: '#6B7280', fontSize: '0.875rem', py: 2 }}>Req. No.</TableCell>
                            <TableCell sx={{ fontWeight: 600, color: '#6B7280', fontSize: '0.875rem', py: 2 }}>Req. Date</TableCell>
                            <TableCell sx={{ fontWeight: 600, color: '#6B7280', fontSize: '0.875rem', py: 2 }}>Department</TableCell>
                            <TableCell sx={{ fontWeight: 600, color: '#6B7280', fontSize: '0.875rem', py: 2 }}>Status</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {myPending.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={4} align="center" sx={{ py: 4, color: '#9CA3AF' }}>
                                No pending approvals
                              </TableCell>
                            </TableRow>
                          ) : myPending.map((row) => (
                            <TableRow
                              key={row.imprest_id} hover
                              sx={{ cursor: 'pointer', '&:last-child td': { border: 0 } }}
                              onClick={() => router.push(`/imprest/view/${row.imprest_id}`)}
                            >
                              <TableCell sx={{ fontSize: '0.875rem', py: 2.5 }}>{row.request_no}</TableCell>
                              <TableCell sx={{ fontSize: '0.875rem', py: 2.5 }}>{fmtDate(row.created_on)}</TableCell>
                              <TableCell sx={{ fontSize: '0.875rem', py: 2.5 }}>{row.department_name}</TableCell>
                              <TableCell sx={{ py: 2.5 }}>{getStatusChip(row.status)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </Paper>

                  {/* Department Pending Approvals */}
                  <Paper elevation={0} sx={{ mb: 3, borderRadius: 2, overflow: 'hidden' }}>
                    <Box sx={{ p: 2.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '1.125rem' }}>
                        Department Pending Approvals
                        <Chip
                          label={deptPending.length}
                          size="small"
                          sx={{ ml: 1, bgcolor: '#FFF3E0', color: '#FF6B35', fontWeight: 700, fontSize: '0.75rem' }}
                        />
                      </Typography>
                      <Box sx={{ display: 'flex', gap: 1 }}>
                        <Button
                          size="small"
                          startIcon={<FilterIcon sx={{ fontSize: '16px !important' }} />}
                          onClick={() => setFilterOpen(true)}
                          sx={{ textTransform: 'none', fontSize: '0.875rem', color: '#6B7280' }}
                        >
                          Filter
                        </Button>
                        <Button
                          size="small"
                          sx={{ textTransform: 'none', fontSize: '0.875rem', color: '#6B7280' }}
                          onClick={() => router.push('/imprest')}
                        >
                          View all
                        </Button>
                      </Box>
                    </Box>
                    <TableContainer>
                      <Table>
                        <TableHead sx={{ bgcolor: '#F9FAFB' }}>
                          <TableRow>
                            <TableCell sx={{ fontWeight: 600, color: '#6B7280', fontSize: '0.875rem', py: 2 }}>Req. No.</TableCell>
                            <TableCell sx={{ fontWeight: 600, color: '#6B7280', fontSize: '0.875rem', py: 2 }}>Req. Date</TableCell>
                            <TableCell sx={{ fontWeight: 600, color: '#6B7280', fontSize: '0.875rem', py: 2 }}>Department</TableCell>
                            <TableCell sx={{ fontWeight: 600, color: '#6B7280', fontSize: '0.875rem', py: 2 }}>Requested By</TableCell>
                            <TableCell sx={{ fontWeight: 600, color: '#6B7280', fontSize: '0.875rem', py: 2 }}>Status</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {deptPending.length === 0 ? (
                            <TableRow>
                              <TableCell colSpan={5} align="center" sx={{ py: 4, color: '#9CA3AF' }}>
                                No department pending approvals
                              </TableCell>
                            </TableRow>
                          ) : deptPending.map((row) => (
                            <TableRow
                              key={row.imprest_id} hover
                              sx={{ cursor: 'pointer', '&:last-child td': { border: 0 } }}
                              onClick={() => router.push(`/imprest/view/${row.imprest_id}`)}
                            >
                              <TableCell sx={{ fontSize: '0.875rem', py: 2.5 }}>{row.request_no}</TableCell>
                              <TableCell sx={{ fontSize: '0.875rem', py: 2.5 }}>{fmtDate(row.created_on)}</TableCell>
                              <TableCell sx={{ fontSize: '0.875rem', py: 2.5 }}>{row.department_name}</TableCell>
                              <TableCell sx={{ fontSize: '0.875rem', py: 2.5 }}>{row.user_requested_name}</TableCell>
                              <TableCell sx={{ py: 2.5 }}>{getStatusChip(row.status)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </Paper>

                  {/* Budget Utilization — placeholder jab tak API na aaye */}
                  <Paper elevation={0} sx={{ borderRadius: 2, overflow: 'hidden' }}>
                    <Box sx={{ p: 2.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '1.125rem' }}>
                        Budget Utilization
                      </Typography>
                    </Box>
                    <Box sx={{ p: 4, textAlign: 'center', color: '#9CA3AF' }}>
                      <Typography variant="body2">
                        Budget data coming soon. Connect budget API to enable this section.
                      </Typography>
                    </Box>
                  </Paper>

                </Grid>

                {/* ── Right Side ── */}
                <Grid item xs={12} lg={4}>

                  {/* Donut Chart — real data */}
                  <Paper elevation={0} sx={{ p: 2, mb: 3, borderRadius: 2 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 600, color: '#374151' }}>
                        Imprest Overview
                      </Typography>
                      <Button
                        size="small"
                        startIcon={<FilterIcon sx={{ fontSize: '16px !important' }} />}
                        onClick={() => setFilterOpen(true)}
                        sx={{ textTransform: 'none', fontSize: '0.875rem', color: '#6B7280' }}
                      >
                        Filter
                      </Button>
                    </Box>

                    {/* Donut SVG */}
                    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', mb: 2 }}>
                      <svg width="180" height="180" viewBox="0 0 180 180">
                        {/* Approved — Green */}
                        <circle
                          cx="90" cy="90" r="60" fill="none"
                          stroke="#4CAF50" strokeWidth="28"
                          strokeDasharray={`${approvedDash} ${CIRCUMFERENCE}`}
                          transform="rotate(-90 90 90)"
                        />
                        {/* Pending — Blue */}
                        <circle
                          cx="90" cy="90" r="60" fill="none"
                          stroke="#5B7FFF" strokeWidth="28"
                          strokeDasharray={`${pendingDash} ${CIRCUMFERENCE}`}
                          strokeDashoffset={-approvedDash}
                          transform="rotate(-90 90 90)"
                        />
                        {/* On Hold — Orange */}
                        <circle
                          cx="90" cy="90" r="60" fill="none"
                          stroke="#FFA726" strokeWidth="28"
                          strokeDasharray={`${onHoldDash} ${CIRCUMFERENCE}`}
                          strokeDashoffset={-(approvedDash + pendingDash)}
                          transform="rotate(-90 90 90)"
                        />
                        {/* Rejected — Red */}
                        <circle
                          cx="90" cy="90" r="60" fill="none"
                          stroke="#EF5350" strokeWidth="28"
                          strokeDasharray={`${rejectedDash} ${CIRCUMFERENCE}`}
                          strokeDashoffset={-(approvedDash + pendingDash + onHoldDash)}
                          transform="rotate(-90 90 90)"
                        />
                        {/* Center total */}
                        <text x="90" y="86" textAnchor="middle" fontSize="18" fontWeight="700" fill="#111827">
                          {total}
                        </text>
                        <text x="90" y="102" textAnchor="middle" fontSize="10" fill="#9CA3AF">
                          Total
                        </text>
                      </svg>
                    </Box>

                    {/* Legend */}
                    <Grid container spacing={1.5}>
                      {[
                        { label: 'Approved', count: chartData.approved, color: '#4CAF50' },
                        { label: 'Pending',  count: chartData.pending,  color: '#5B7FFF' },
                        { label: 'On Hold',  count: chartData.onHold,   color: '#FFA726' },
                        { label: 'Rejected', count: chartData.rejected, color: '#EF5350' },
                      ].map((item) => (
                        <Grid item xs={6} key={item.label}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: item.color, flexShrink: 0 }} />
                            <Box>
                              <Typography variant="caption" sx={{ color: '#6B7280', fontSize: '0.7rem', display: 'block', lineHeight: 1.2 }}>
                                {item.label}
                              </Typography>
                              <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '1rem', color: '#1A1A1A', lineHeight: 1.2 }}>
                                {item.count}
                              </Typography>
                            </Box>
                          </Box>
                        </Grid>
                      ))}
                    </Grid>
                  </Paper>

                  {/* Quick Actions */}
                  <Paper elevation={0} sx={{ p: 2, borderRadius: 2 }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2, fontSize: '1rem' }}>
                      Quick Actions
                    </Typography>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                      {[
                        { label: 'Imprest Request',      icon: <DocumentIcon sx={{ color: 'white', fontSize: '1.1rem' }} />, route: '/imprest' },
                        { label: 'Payment Authorization', icon: <PaymentIcon  sx={{ color: 'white', fontSize: '1.1rem' }} />, route: '/payament/payment_authorization' },
                      ].map((action) => (
                        <Card
                          key={action.label}
                          elevation={0}
                          onClick={() => router.push(action.route)}
                          sx={{
                            bgcolor: '#FFF4F0', borderRadius: 2, cursor: 'pointer',
                            transition: 'all 0.2s',
                            '&:hover': {
                              bgcolor: '#FFE8DF',
                              transform: 'translateY(-2px)',
                              boxShadow: '0 4px 12px rgba(255,107,53,0.15)',
                            },
                          }}
                        >
                          <CardContent sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, '&:last-child': { pb: 2 } }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                              <Box sx={{ bgcolor: '#FF6B35', p: 1.2, borderRadius: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                {action.icon}
                              </Box>
                              <Typography sx={{ fontWeight: 600, fontSize: '0.875rem' }}>
                                {action.label}
                              </Typography>
                            </Box>
                            <ChevronRightIcon sx={{ color: '#FF6B35', fontSize: '1.1rem' }} />
                          </CardContent>
                        </Card>
                      ))}
                    </Box>
                  </Paper>

                </Grid>
              </Grid>
            )}
          </Box>
        </Box>
      </Box>

      {/* Filter Dialog */}
      <Dialog
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3, boxShadow: '0 20px 60px rgba(0,0,0,0.15)' } }}
      >
        {/* <DialogTitle sx={{ pb: 1 }}>
          <Typography variant="h6" sx={{ fontWeight: 600 }}>Filter Results</Typography>
        </DialogTitle> */}
        <DialogTitle
          sx={{
            pb: 1,
            fontWeight: 600,
            fontSize: '1.25rem'
          }}
        >
          Filter Results
        </DialogTitle>
        <DialogContent sx={{ pt: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, pt: 1 }}>
            <TextField
              select fullWidth label="Department"
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
            >
              <MenuItem value="">All Departments</MenuItem>
              {departments.map(dep=>(
                <MenuItem
                    key={dep.id}
                    value={dep.department_name}
                >
                    {dep.department_name}
                </MenuItem>
                ))}
            </TextField>

            <Box sx={{ display: 'flex', gap: 2 }}>
              <TextField
                select fullWidth label="Year"
                value={selectedYear}
                onChange={(e) => setSelectedYear(e.target.value)}
              >
                <MenuItem value="">All Years</MenuItem>
                {years.map((y) => <MenuItem key={y} value={y}>{y}</MenuItem>)}
              </TextField>

              <TextField
                select fullWidth label="Month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
              >
                <MenuItem value="">All Months</MenuItem>
                {months.map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
              </TextField>
            </Box>
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button
            onClick={handleCancel}
            sx={{ textTransform: 'none', color: '#6B7280', fontWeight: 500 }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSearch}
            variant="contained"
            sx={{ textTransform: 'none', bgcolor: '#FF6B35', fontWeight: 600, px: 3, '&:hover': { bgcolor: '#FF5722' } }}
          >
            Search Results
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}