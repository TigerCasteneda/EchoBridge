/**
 * admin-manage Edge Function
 * 使用 service_role 执行管理员写操作（绕过 RLS）
 * 路由：POST /admin-manage
 * Body: { action, payload }
 * action:
 *   - upsert_exhibit   展品新增/编辑
 *   - delete_exhibit   展品删除
 *   - upsert_zone      展区新增/编辑
 *   - delete_zone      展区删除
 */
import {createClient} from 'jsr:@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {headers: corsHeaders})
  }
  if (req.method !== 'POST') {
    return new Response('Method Not Allowed', {status: 405, headers: corsHeaders})
  }

  // 使用 service_role 客户端绕过 RLS
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  )

  // 验证调用者身份（必须是 admin）
  const authHeader = req.headers.get('Authorization')
  if (!authHeader) {
    return new Response(JSON.stringify({error: '未授权'}), {
      status: 401,
      headers: {...corsHeaders, 'Content-Type': 'application/json'},
    })
  }

  const token = authHeader.replace('Bearer ', '')
  const anonClient = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    {global: {headers: {Authorization: `Bearer ${token}`}}}
  )
  const {data: {user}, error: userError} = await anonClient.auth.getUser()
  if (userError || !user) {
    return new Response(JSON.stringify({error: '用户未登录'}), {
      status: 401,
      headers: {...corsHeaders, 'Content-Type': 'application/json'},
    })
  }

  // 查询用户角色
  const {data: profile} = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  if (profile?.role !== 'admin') {
    return new Response(JSON.stringify({error: '无管理员权限'}), {
      status: 403,
      headers: {...corsHeaders, 'Content-Type': 'application/json'},
    })
  }

  let body: {action: string; payload: Record<string, unknown>}
  try {
    body = await req.json()
  } catch {
    return new Response(JSON.stringify({error: 'Invalid JSON'}), {
      status: 400,
      headers: {...corsHeaders, 'Content-Type': 'application/json'},
    })
  }

  const {action, payload} = body

  try {
    switch (action) {
      case 'upsert_exhibit': {
        const {id, ...fields} = payload
        if (id) {
          const {error} = await supabase
            .from('exhibits')
            .update({...fields, updated_at: new Date().toISOString()})
            .eq('id', id as string)
          if (error) throw error
          return Response.json({success: true, id}, {headers: corsHeaders})
        } else {
          const {data, error} = await supabase
            .from('exhibits')
            .insert(fields)
            .select('id')
            .maybeSingle()
          if (error) throw error
          return Response.json({success: true, id: data?.id}, {headers: corsHeaders})
        }
      }

      case 'delete_exhibit': {
        const {id} = payload
        const {error} = await supabase.from('exhibits').delete().eq('id', id as string)
        if (error) throw error
        return Response.json({success: true}, {headers: corsHeaders})
      }

      case 'upsert_zone': {
        const {id, ...fields} = payload
        if (id) {
          const {error} = await supabase
            .from('zones')
            .update(fields)
            .eq('id', id as string)
          if (error) throw error
          return Response.json({success: true, id}, {headers: corsHeaders})
        } else {
          const {data, error} = await supabase
            .from('zones')
            .insert(fields)
            .select('id')
            .maybeSingle()
          if (error) throw error
          return Response.json({success: true, id: data?.id}, {headers: corsHeaders})
        }
      }

      case 'delete_zone': {
        const {id} = payload
        // 检查该展区下是否还有展品
        const {count} = await supabase
          .from('exhibits')
          .select('id', {count: 'exact', head: true})
          .eq('zone_id', id as string)
        if ((count ?? 0) > 0) {
          return Response.json(
            {success: false, error: '该展区下仍有展品，无法删除'},
            {status: 400, headers: corsHeaders}
          )
        }
        const {error} = await supabase.from('zones').delete().eq('id', id as string)
        if (error) throw error
        return Response.json({success: true}, {headers: corsHeaders})
      }

      default:
        return Response.json({error: `未知操作: ${action}`}, {status: 400, headers: corsHeaders})
    }
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e)
    return Response.json({error: msg}, {status: 500, headers: corsHeaders})
  }
})
