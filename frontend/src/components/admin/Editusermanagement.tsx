
'use client'

import React, { useEffect, useState } from 'react'
import {
  Box,
  Typography,
  TextField,
  MenuItem,
  Button,
  Paper,
  CircularProgress,
  Alert,
  Skeleton,
} from '@mui/material'
import { useRouter, useParams } from 'next/navigation'
import Sidebar from '../main/Sidebar'
import { UsersService } from '../../lib/api/services/users.service'
import type { UpdateUserInput } from '../../lib/types/user'
import { toast } from 'react-toastify'
const ApiUrl = process.env.NEXT_PUBLIC_API_URL
// ✅ Department static list (alag hai roles se)
const DEPARTMENTS = ['Admin', 'HR', 'Management', 'Finance', 'ICT']

export default function EditUser() {
  const router = useRouter()
  const params = useParams()
  const userId = params.id as string

  const [selectedMenu, setSelectedMenu] = useState('User Management')
  const [loading, setLoading] = useState(false)
  const [fetchingUser, setFetchingUser] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [rolesList, setRolesList] = useState<any[]>([])
  const [loadingRoles, setLoadingRoles] = useState(false)

  const [formData, setFormData] = useState({
    userName: '',
    userEmail: '',
    user_password: '',
    individualRole: '',
    department: '',
    departmentRole: '',
    status: 'Active' as 'Active' | 'Inactive',
  })

  const [errors, setErrors] = useState({
    userName: '',
    userEmail: '',
    individualRole: '',
    department: '',
    departmentRole: '',
  })

  // ✅ Roles API se fetch (sirf roles ke liye)
  useEffect(() => {
    fetchRoles()
  }, [])

  const fetchRoles = async () => {
    try {
      setLoadingRoles(true)
      const res = await fetch(`${ApiUrl}/users/roles/`)
      const data = await res.json()
      setRolesList(data)
    } catch (err) {
      console.error('Failed to load roles', err)
      toast.error('Failed to load roles')
    } finally {
      setLoadingRoles(false)
    }
  }

  // ✅ User data fetch
  useEffect(() => {
    const fetchUser = async () => {
      try {
        setFetchingUser(true)
        setError(null)

        const user = await UsersService.getUser(Number(userId))

        setFormData({
          userName: user.user_name,
          userEmail: user.user_email,
          user_password: '',
          individualRole: user.individual_role,
          department: user.department,
          departmentRole: user.department_role,
          status: user.status,
        })
      } catch (err: any) {
        console.error('Error fetching user:', err)
        setError('Failed to load user data. Please try again.')
        toast.error('Failed to load user data')
      } finally {
        setFetchingUser(false)
      }
    }

    if (userId) fetchUser()
  }, [userId])

  const handleChange = (field: string, value: string) => {
  setFormData((prev) => ({
    ...prev,
    [field]: value,
  }))

  setErrors((prev) => ({
    ...prev,
    [field]: '',
  }))
}

  const validateForm = (): boolean => {
    const newErrors = {
      userName: '',
      userEmail: '',
      individualRole: '',
      department: '',
      departmentRole: '',
    }

    let isValid = true

    if (!formData.userName.trim()) {
      newErrors.userName = 'User name is required'
      isValid = false
    }

    if (!formData.userEmail.trim()) {
      newErrors.userEmail = 'Email is required'
      isValid = false
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.userEmail)) {
      newErrors.userEmail = 'Invalid email format'
      isValid = false
    }

    const isAdmin = formData.individualRole === 'Admin'

    // ✅ Dono blank nahi ho sakte
    if (!formData.individualRole && !formData.departmentRole) {
      newErrors.individualRole = 'Individual Role ya Department Role zaroor chahiye'
      isValid = false
    }

    // ✅ Admin nahi hai to department required
    if (!isAdmin && !formData.department) {
      newErrors.department = 'Department is required'
      isValid = false
    }

    setErrors(newErrors)
    return isValid
  }

  const handleSave = async () => {
    if (!validateForm()) return

    setLoading(true)

    try {
      const isAdmin = formData.individualRole === 'Admin'

      const userData: UpdateUserInput = {
        user_name: formData.userName,
        user_email: formData.userEmail,
        individual_role: formData.individualRole,
        // ✅ Department Role select hai to wahi jayega, warna Individual Role se chalega
        department: isAdmin ? '' : formData.department,
        department_role: isAdmin ? '' : formData.departmentRole,
        status: formData.status,
      }

      if (formData.user_password.trim()) {
        if (formData.user_password.length < 6) {
          toast.error('Password must be at least 6 characters')
          setLoading(false)
          return
        }
        userData.user_password = formData.user_password
      }

      await UsersService.updateUser(Number(userId), userData)

      toast.success('User updated successfully!')
      setTimeout(() => router.push('/admin/usermanagement'), 1500)
    } catch (err: any) {
      console.error('Error updating user:', err)
      toast.error(err.message || 'Failed to update user. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // Loading skeleton
  if (fetchingUser) {
    return (
      <Box sx={{ display: 'flex', height: '100vh', overflow: 'hidden', bgcolor: '#F5F7FA' }}>
        <Sidebar selectedMenu={selectedMenu} onMenuSelect={setSelectedMenu} />
        <Box sx={{ flex: 1, p: 4 }}>
          <Skeleton variant="text" width={200} height={40} sx={{ mb: 3 }} />
          <Paper sx={{ p: 3 }}>
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 3 }}>
              {[...Array(7)].map((_, i) => (
                <Skeleton key={i} variant="rectangular" height={40} />
              ))}
            </Box>
          </Paper>
        </Box>
      </Box>
    )
  }

  // Error state
  if (error) {
    return (
      <Box sx={{ display: 'flex', height: '100vh', overflow: 'hidden', bgcolor: '#F5F7FA' }}>
        <Sidebar selectedMenu={selectedMenu} onMenuSelect={setSelectedMenu} />
        <Box sx={{ flex: 1, p: 4 }}>
          <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>
          <Button variant="outlined" onClick={() => router.push('/admin/usermanagement')}>
            Back to List
          </Button>
        </Box>
      </Box>
    )
  }

  return (
    <Box sx={{ display: 'flex', height: '100vh', overflow: 'hidden', bgcolor: '#F5F7FA' }}>
      <Sidebar selectedMenu={selectedMenu} onMenuSelect={setSelectedMenu} />

      <Box sx={{ flex: 1, p: 4, overflowY: 'auto' }}>
        <Typography variant="h5" sx={{ mb: 3, fontWeight: 600 }}>
          Edit User
        </Typography>

        <Paper sx={{ p: 3 }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 3 }}>

            {/* User Name */}
            <TextField
              label="User Name"
              size="small"
              value={formData.userName}
              onChange={(e) => handleChange('userName', e.target.value)}
              error={!!errors.userName}
              helperText={errors.userName}
              required
              disabled={loading}
            />

            {/* User Email */}
            <TextField
              label="User Email"
              type="email"
              size="small"
              value={formData.userEmail}
              onChange={(e) => handleChange('userEmail', e.target.value)}
              error={!!errors.userEmail}
              helperText={errors.userEmail}
              required
              disabled={loading}
            />

            {/* User Password */}
            <TextField
              label="User Password"
              type="password"
              size="small"
              value={formData.user_password}
              onChange={(e) => handleChange('user_password', e.target.value)}
              helperText="Leave blank to keep current password"
              disabled={loading}
            />

            {/* Individual Role — disabled agar department select hai */}
            <TextField
              label="Individual Role"
              select
              size="small"
              value={formData.individualRole}
              onChange={(e) => handleChange('individualRole', e.target.value)}
              error={!!errors.individualRole}
              helperText={
                errors.individualRole ||
                (formData.department ? 'Not needed — Department is set' : '')
              }
              required={!formData.department}
              // disabled={loading || !!formData.department}
              disabled={loading}
            >
              {loadingRoles ? (
                <MenuItem disabled>Loading...</MenuItem>
              ) : (
                rolesList.map((role) => (
                  <MenuItem key={role.id} value={role.role_name}>
                    {role.role_name}
                  </MenuItem>
                ))
              )}
            </TextField>

            {/* Department — ✅ static DEPARTMENTS list, Admin ho to disabled */}
            <TextField
              label="Department"
              select
              size="small"
              value={formData.department}
              onChange={(e) => handleChange('department', e.target.value)}
              error={!!errors.department}
              helperText={
                errors.department ||
                (formData.individualRole === 'Admin' ? 'Not required for Admin' : '')
              }
              required={formData.individualRole !== 'Admin'}
              // disabled={loading || formData.individualRole === 'Admin'}
              disabled={loading}
            >
              {DEPARTMENTS.map((dept) => (
                <MenuItem key={dept} value={dept}>
                  {dept}
                </MenuItem>
              ))}
            </TextField>

            {/* Department Role — ✅ rolesList, Admin ho to disabled */}
            <TextField
              label="Department Role"
              select
              size="small"
              value={formData.departmentRole}
              onChange={(e) => handleChange('departmentRole', e.target.value)}
              error={!!errors.departmentRole}
              helperText={
                errors.departmentRole ||
                (formData.departmentRole
                  ? 'This will be the effective role'
                  : 'Optional — leave blank to use Individual Role')
              }
              disabled={loading || formData.individualRole === 'Admin'}
            >
              <MenuItem value=""><em>None (use Individual Role)</em></MenuItem>
              {loadingRoles ? (
                <MenuItem disabled>Loading...</MenuItem>
              ) : (
                rolesList.map((role) => (
                  <MenuItem key={role.id} value={role.role_name}>
                    {role.role_name}
                  </MenuItem>
                ))
              )}
            </TextField>

            {/* Status */}
            <TextField
              label="Status"
              select
              size="small"
              value={formData.status}
              onChange={(e) => handleChange('status', e.target.value)}
              disabled={loading}
            >
              <MenuItem value="Active">Active</MenuItem>
              <MenuItem value="Inactive">Inactive</MenuItem>
            </TextField>

          </Box>

          <Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
            <Button
              variant="outlined"
              onClick={() => router.push('/admin/usermanagement')}
              disabled={loading}
              sx={{ minWidth: 100 }}
            >
              Cancel
            </Button>
            <Button
              variant="contained"
              onClick={handleSave}
              disabled={loading}
              sx={{
                bgcolor: '#FF6B35',
                '&:hover': { bgcolor: '#E55A2B' },
                minWidth: 100,
              }}
            >
              {loading ? <CircularProgress size={24} color="inherit" /> : 'Update'}
            </Button>
          </Box>
        </Paper>
      </Box>
    </Box>
  )
}