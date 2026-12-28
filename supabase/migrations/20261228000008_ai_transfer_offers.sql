-- ============================================================================
-- ONZE MANAGER — IA ATIVA NO MERCADO (PROPOSTAS RECEBIDAS)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.save_transfer_offers (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  save_id UUID REFERENCES public.saves(id) ON DELETE CASCADE NOT NULL,
  player_id UUID REFERENCES public.players(id) ON DELETE CASCADE NOT NULL,
  buyer_club_id UUID REFERENCES public.clubs(id) ON DELETE CASCADE NOT NULL,
  seller_club_id UUID REFERENCES public.clubs(id) ON DELETE CASCADE NOT NULL,
  offer_amount BIGINT NOT NULL CHECK (offer_amount > 0),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED')),
  offer_date DATE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_save_transfer_offers_lookup
  ON public.save_transfer_offers (save_id, seller_club_id, status);

ALTER TABLE public.save_transfer_offers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Manage save_transfer_offers" ON public.save_transfer_offers;
CREATE POLICY "Manage save_transfer_offers"
  ON public.save_transfer_offers FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.saves s WHERE s.id = save_id AND s.user_id = (SELECT auth.uid())));

CREATE OR REPLACE FUNCTION public.respond_transfer_offer(
  p_save_id UUID,
  p_offer_id UUID,
  p_accept BOOLEAN
) RETURNS JSONB AS $$
DECLARE
  v_auth_uid UUID := auth.uid();
  v_offer RECORD;
  v_current_date DATE;
  v_buyer_balance BIGINT;
  v_player_name TEXT;
BEGIN
  IF v_auth_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  SELECT "current_date" INTO v_current_date
  FROM public.saves
  WHERE id = p_save_id AND user_id = v_auth_uid;

  IF v_current_date IS NULL THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  SELECT * INTO v_offer
  FROM public.save_transfer_offers
  WHERE id = p_offer_id AND save_id = p_save_id AND status = 'PENDING'
  FOR UPDATE;

  IF v_offer.id IS NULL THEN
    RETURN jsonb_build_object('error', 'Proposta não encontrada ou já respondida.');
  END IF;

  IF NOT p_accept THEN
    UPDATE public.save_transfer_offers SET status = 'REJECTED' WHERE id = p_offer_id;
    RETURN jsonb_build_object('success', true, 'status', 'REJECTED');
  END IF;

  SELECT finance_balance INTO v_buyer_balance
  FROM public.save_clubs
  WHERE save_id = p_save_id AND club_id = v_offer.buyer_club_id
  FOR UPDATE;

  IF v_buyer_balance < v_offer.offer_amount THEN
    UPDATE public.save_transfer_offers SET status = 'REJECTED' WHERE id = p_offer_id;
    RETURN jsonb_build_object('error', 'O clube comprador não possui mais saldo suficiente.');
  END IF;

  SELECT (first_name || ' ' || last_name) INTO v_player_name
  FROM public.players WHERE id = v_offer.player_id;

  UPDATE public.save_clubs
  SET finance_balance = finance_balance - v_offer.offer_amount
  WHERE save_id = p_save_id AND club_id = v_offer.buyer_club_id;

  UPDATE public.save_clubs
  SET finance_balance = finance_balance + v_offer.offer_amount
  WHERE save_id = p_save_id AND club_id = v_offer.seller_club_id;

  UPDATE public.save_players
  SET club_id = v_offer.buyer_club_id, squad_status = 'RESERVE'
  WHERE save_id = p_save_id AND player_id = v_offer.player_id;

  INSERT INTO public.save_finances_ledger (save_id, club_id, entry_date, category, amount, description)
  VALUES
    (p_save_id, v_offer.seller_club_id, v_current_date, 'TRANSFERS', v_offer.offer_amount, 'Venda (IA): ' || COALESCE(v_player_name, 'Atleta')),
    (p_save_id, v_offer.buyer_club_id, v_current_date, 'TRANSFERS', -v_offer.offer_amount, 'Compra (IA): ' || COALESCE(v_player_name, 'Atleta'));

  UPDATE public.save_transfer_offers SET status = 'ACCEPTED' WHERE id = p_offer_id;

  RETURN jsonb_build_object('success', true, 'status', 'ACCEPTED');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION public.respond_transfer_offer(uuid, uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.respond_transfer_offer(uuid, uuid, boolean) TO authenticated;
