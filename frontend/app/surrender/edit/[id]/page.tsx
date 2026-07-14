
// 'use client'

// import { useParams } from 'next/navigation'
// import CreateSurrender from '../../../../src/components/surrender/CreateSurrender'

// export default function EditSurrenderPage() {
//   const { id } = useParams()

//   return (
//     <CreateSurrender
//       imprestNumber={id}
//       mode="view"   // read only
//     />
//   )
// }

'use client'

import { use } from 'react'
import EditSurrender from '../../../../src/components/surrender/CreateSurrender';

export default function EditSurrenders({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)

  return (
    <EditSurrender
      // userId={id}
      // mode="edit"
    />
  )
}