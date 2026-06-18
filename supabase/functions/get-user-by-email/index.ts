import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // CORS preflight 처리
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    )

    const { email } = await req.json()

    if (!email) {
      return new Response(
        JSON.stringify({ error: '이메일이 필요합니다.' }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400
        },
      )
    }

    // Service Role Key로 auth.users 조회
    const { data: { users }, error } = await supabaseClient.auth.admin.listUsers()

    if (error) {
      throw error
    }

    const user = users.find(u => u.email === email)

    if (!user) {
      return new Response(
        JSON.stringify({
          error: '해당 이메일로 가입된 사용자를 찾을 수 없습니다.',
          message: `${email} 이메일로 가입된 사용자가 없습니다. 회원가입을 먼저 해주세요.`
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 404
        },
      )
    }

    return new Response(
      JSON.stringify({
        user: {
          id: user.id,
          email: user.email
        }
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200
      },
    )
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500
      },
    )
  }
})
