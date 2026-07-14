'use client'

import React, { useState ,useEffect} from 'react'
import {
  Box,
  Typography,
  TextField,
  MenuItem,
  Button,
  Paper,
  Alert,
  CircularProgress,
} from '@mui/material'
import { useRouter } from 'next/navigation'
import Sidebar from '../main/Sidebar'
import { UsersService } from '../../lib/api/services/users.service'
import type { CreateUserInput } from '../../lib/types/user'
import { toast } from 'react-toastify'  // Import toast
const ApiUrl = process.env.NEXT_PUBLIC_API_URL

// const sites = ['Delhi Office', 'Mumbai Office', 'Bangalore Office', 'Kolkata Office']
const DEPARTMENTS = ['Admin', 'HR', 'Management', 'Finance', 'ICT']
export default function AddUser() {
  const router = useRouter()
  const [selectedMenu, setSelectedMenu] = useState('User Management')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [rolesList, setRolesList] = useState<any[]>([])
  const [department, setDepartment] = useState<any[]>([])


const [loadingRoles, setLoadingRoles] = useState(false)

  const [formData, setFormData] = useState({
    userName: '',
    userEmail: '',
    userPassword: '',
    individualRole: '',
    department: '',
    departmentRole: '',
    status: 'Active' as 'Active' | 'Inactive',
  })
  const [currentUser, setCurrentUser] = useState<any>(null)

  const [errors, setErrors] = useState({
    userName: '',
    userEmail: '',
    userPassword: '',
    individualRole: '',
    department: '',
    departmentRole: '',
  })

  const handleChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    // Clear error when user types
    if (errors[field as keyof typeof errors]) {
      setErrors((prev) => ({ ...prev, [field]: '' }))
    }
    setError(null)
  }

const validateForm = (): boolean => {
  const newErrors = {
    userName: '',
    userEmail: '',
    userPassword: '',
    individualRole: '',
    department: '',
    departmentRole: '',
  }

  const currentRole = (
    currentUser?.role_details?.role_name ||
    currentUser?.individual_role ||
    currentUser?.department_role ||
    ''
  ).trim().toLowerCase()
  const currentUserIsAdmin = currentRole === 'admin'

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

  if (!formData.userPassword.trim()) {
    newErrors.userPassword = 'Password is required'
    isValid = false
  } else if (formData.userPassword.length < 6) {
    newErrors.userPassword = 'Password must be at least 6 characters'
    isValid = false
  }

  // ✅ Department Role select kiya to Individual matter nahi
  // ✅ Individual select kiya to Department Role optional hai
  // ✅ Dono blank = error
  const isAdmin = formData.individualRole === 'Admin'

  if (!formData.departmentRole && !formData.individualRole) {
    newErrors.individualRole = 'Individual Role or Department Role is required'
    isValid = false
  }

  if (!currentUserIsAdmin && formData.individualRole === 'Admin') {
    newErrors.individualRole = 'Only Admin can assign Individual Role Admin'
    isValid = false
  }

  if (!currentUserIsAdmin && formData.departmentRole === 'Admin') {
    newErrors.departmentRole = 'Only Admin can assign Department Role Admin'
    isValid = false
  }

  // Department: Admin ko chhoD ke always required
  if (!isAdmin && !formData.department) {
    newErrors.department = 'Department is required'
    isValid = false
  }

  setErrors(newErrors)
  return isValid
}

  const handleSave = async () => {
    // Validate form
    if (!validateForm()) {
      // setError('Please fill in all required fields correctly')
      return
    }

    setLoading(true)
    setError(null)
    setSuccess(false)

    try {
      // Prepare data for API (match API field names)
      const userData: CreateUserInput = {
        user_name: formData.userName,
        user_email: formData.userEmail,
        user_password: formData.userPassword,
        individual_role: formData.individualRole || '',
        department: formData.individualRole === 'Admin' ? '' : formData.department,
        department_role: formData.individualRole === 'Admin' ? '' : formData.departmentRole,
        status: formData.status,
      }

      // Call API
      await UsersService.createUser(userData)

      setSuccess(true)
      toast.success('User created successfully!')
      // Redirect after 1.5 seconds
      setTimeout(() => {
        router.push('/admin/usermanagement')
      }, 1500)
    } catch (err: any) {
      console.error('Error creating user:', err)
      toast.error(err.message || 'Failed to create user. Please try again.')
      setError(err.message || 'Failed to create user. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleCancel = () => {
    router.push('/admin/usermanagement')
  }

  useEffect(() => {
    fetchRoles()
    fetchDepartment()
    const storedUser = localStorage.getItem('user')
    if (storedUser) {
      setCurrentUser(JSON.parse(storedUser))
    }
  }, [])

const fetchRoles = async () => {
  try {
    setLoadingRoles(true)
    const res = await fetch(`${ApiUrl}/users/roles/`)
    const data = await res.json()
    setRolesList(data)
  } catch (err) {
    console.error('Failed to load roles', err)
  } finally {
    setLoadingRoles(false)
  }
}
const fetchDepartment = async () => {
  try {
    setLoadingRoles(true)
    const res = await fetch(`${ApiUrl}/department/departments/`)
    const data = await res.json()
    setDepartment(data)
  } catch (err) {
    console.error('Failed to load roles', err)
  } finally {
    setLoadingRoles(false)
  }
}

  return (
    <Box sx={{ display: 'flex', height: '100vh', overflow: 'hidden', bgcolor: '#F5F7FA' }}>
      <Sidebar selectedMenu={selectedMenu} onMenuSelect={setSelectedMenu} />

      <Box sx={{ flex: 1, p: 4, overflowY: 'auto' }}>
        <Typography variant="h5" sx={{ mb: 3, fontWeight: 600 }}>
          Add User
        </Typography>

        {/* Success Alert */}
        {success && (
          <Alert severity="success" sx={{ mb: 2 }}>
            User created successfully! Redirecting...
          </Alert>
        )}

        {/* Error Alert */}
        {error && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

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
              value={formData.userPassword}
              onChange={(e) => handleChange('userPassword', e.target.value)}
              error={!!errors.userPassword}
              helperText={errors.userPassword}
              required
              disabled={loading}
            />

            {/* Individual Site */}
           {/* Individual Role — disabled agar Department Role already selected hai */}
{/* <TextField
  label="Individual Role"
  select
  size="small"
  value={formData.individualRole}
  onChange={(e) => handleChange('individualRole', e.target.value)}
  error={!!errors.individualRole}
  helperText={errors.individualRole || (formData.departmentRole ? 'Not needed — Department Role is set' : '')}
  disabled={loading || !!formData.departmentRole}
  required={!formData.departmentRole}
>
  {rolesList.map((role) => {
    const currentRole = (
      currentUser?.role_details?.role_name ||
      currentUser?.individual_role ||
      currentUser?.department_role ||
      ''
    ).trim().toLowerCase()
    const disableAdminOption = currentRole !== 'admin' && role.role_name === 'Admin'

    return (
      <MenuItem key={role.id} value={role.role_name} disabled={disableAdminOption}>
        {role.role_name}
      </MenuItem>
    )
  })}
</TextField> */}

{/* Department — Admin ho to optional */}
<TextField
  label="Department"
  select
  size="small"
  value={formData.department}
  onChange={(e) => handleChange('department', e.target.value)}
  error={!!errors.department}
  helperText={errors.department || (formData.individualRole === 'Admin' ? 'Not required for Admin' : '')}
  required={formData.individualRole !== 'Admin'}
  disabled={loading || formData.individualRole === 'Admin'}
>
   {department.map((dept) => (
                  <MenuItem key={dept.department_id} value={dept.department_name}>
                    {dept.department_name}
                  </MenuItem>
                ))}
</TextField>

{/* Department Role — select karo to Individual disable ho jaata hai */}
<TextField
  label="Role"
  select
  size="small"
  value={formData.departmentRole}
  onChange={(e) => handleChange('departmentRole', e.target.value)}
  error={!!errors.departmentRole}
  // helperText={errors.departmentRole || (formData.departmentRole ? 'This will be the effective role' : 'Optional — leave blank to use Individual Role')}
  disabled={loading || formData.individualRole === 'Admin'}
>
  {/* <MenuItem value=""><em>None (use Individual Role)</em></MenuItem> */}
  {rolesList.map((role) => {
    const currentRole = (
      currentUser?.role_details?.role_name ||
      currentUser?.individual_role ||
      currentUser?.department_role ||
      ''
    ).trim().toLowerCase()
    const disableAdminOption = currentRole !== 'admin' && role.role_name === 'Admin'

    return (
      <MenuItem key={role.id} value={role.role_name} disabled={disableAdminOption}>
        {role.role_name}
      </MenuItem>
    )
  })}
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

          {/* Buttons */}
          <Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
            <Button
              variant="outlined"
              onClick={handleCancel}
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
              {loading ? <CircularProgress size={24} color="inherit" /> : 'Save'}
            </Button>
          </Box>
        </Paper>
      </Box>
    </Box>
  )
}