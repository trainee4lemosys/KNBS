export function getLoggedInUser() {
  try {
    const raw = localStorage.getItem('user')
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function getPaymentPermissions(user: any) {
  const department = user?.department || ''

  const individualRole =
    user?.individual_role ||
    user?.role_details?.role_name ||
    ''

  const role = individualRole !== "" ? "individual_role" : "department_role"

  const departmentRole = user?.department_role || ''

  // Department role has higher priority
  const effectiveRole = departmentRole || individualRole

  const isAdminDept =
    department === 'Admin' || department === 'Management'

  const isFinanceDept = department === 'Finance'

  // Department role assigned
  const isDepartmentUser = departmentRole === 'User'
  const isDepartmentManager = departmentRole === 'Manager'

  // Individual role
  const isIndividualUser = individualRole === 'User'
  const isIndividualManager = individualRole === 'Manager'

  const isDirector = effectiveRole === 'Director'
  const isAdmin = effectiveRole === 'Admin'
  const isViewer = effectiveRole === 'Viewer'

  return {
    canView:
      !isViewer || isViewer,

    // Create Payment
    canCreate:
      (isAdmin && (isAdminDept || isFinanceDept))||
      isDirector ||
      (isAdminDept && effectiveRole === 'Admin' )||
      (isFinanceDept && isDepartmentManager)||
      (isFinanceDept && isIndividualManager),

    canSubmit:
      isAdmin ||
      isDirector ||
      (isAdminDept && effectiveRole === 'Admin' )||
      (isFinanceDept && isDepartmentManager)||
      (isFinanceDept && isIndividualManager),

    // Approve Payment
    canApprove:
     (isAdmin && isAdminDept) ||
      isDirector ||
      (isAdminDept && effectiveRole === 'Admin' ) ||
      (isFinanceDept && isDepartmentManager)||
      (isFinanceDept && isIndividualManager),

    // Process Payment
    canProcess:
      (isAdmin && (isAdminDept && effectiveRole === 'Admin' ))||
      isDirector || 
       (isFinanceDept && isDepartmentManager ) ||
       (isFinanceDept && isAdmin),
      // (isFinanceDept &&
      //   (isDepartmentUser || isDepartmentManager || isIndividualUser || isIndividualManager)),

    canDelete:
      (isAdmin && (isAdminDept && effectiveRole === 'Admin' )) ||
      isDirector,
      // isAdminDept ,
      // (isFinanceDept && isDepartmentManager)||
      // (isFinanceDept && isIndividualManager),

    canCancel:
      (isAdmin && (isAdminDept && effectiveRole !== 'User' )) ||
      isDirector,
      // isAdminDept ,
      // (isFinanceDept && isDepartmentManager)||
      // (isFinanceDept && isIndividualManager),
  }
}