const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') return new Response(null, {headers: corsHeaders})
  if (req.method !== 'POST') return new Response('Method Not Allowed', {status: 405, headers: corsHeaders})

  let messages: Array<{role: string; content: string}>
  try {
    const body = await req.json()
    messages = body.messages
    if (!messages || !Array.isArray(messages) || messages.length === 0) throw new Error('messages required')
  } catch (err) {
    return new Response(JSON.stringify({error: `Invalid body: ${(err as Error).message}`}), {
      status: 400, headers: {...corsHeaders, 'Content-Type': 'application/json'},
    })
  }

  const apiKey = Deno.env.get('INTEGRATIONS_API_KEY')
  if (!apiKey) return new Response(JSON.stringify({error: 'Server config error'}), {
    status: 500, headers: {...corsHeaders, 'Content-Type': 'application/json'},
  })

  const upstream = await fetch(
    'https://app-bo5qnmsdv3ep-api-zYkZz8qovQ1L-gateway.appmiaoda.com/v2/chat/completions',
    {
      method: 'POST',
      headers: {'Content-Type': 'application/json', 'X-Gateway-Authorization': `Bearer ${apiKey}`},
      body: JSON.stringify({messages, enable_thinking: false}),
    }
  )

  if (upstream.status === 429 || upstream.status === 402) {
    return new Response(await upstream.text(), {status: upstream.status, headers: {...corsHeaders, 'Content-Type': 'application/json'}})
  }
  if (!upstream.ok || !upstream.body) {
    return new Response(JSON.stringify({error: `Upstream error: ${upstream.status}`}), {
      status: 502, headers: {...corsHeaders, 'Content-Type': 'application/json'},
    })
  }

  return new Response(upstream.body, {
    headers: {
      ...corsHeaders,
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
    },
  })
})
