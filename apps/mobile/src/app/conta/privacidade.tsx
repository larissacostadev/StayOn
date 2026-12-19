import { router } from 'expo-router';
import { Share, View } from 'react-native';
import { api } from '@/api/client';
import { useConsents, useDeleteHealthData, useSetConsent, type ConsentPurpose } from '@/api/hooks';
import { Switch } from '@/components/Controls';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { Group, ListItem, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { confirmAction } from '@/lib/confirm';
import { brDate } from '@/lib/format';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

/** LGPD controls: consents (with date), data copy, health data erasure, legal texts and account deletion. */
export default function PrivacidadeDados() {
  const t = useTheme();
  const toast = useToast();
  const consents = useConsents();
  const setConsent = useSetConsent();
  const wipeHealth = useDeleteHealthData();
  if (consents.isLoading) return <Screen><TopBar title="PRIVACIDADE E DADOS" /><Loading /></Screen>;
  if (consents.isError && !consents.data) return <Screen><TopBar title="PRIVACIDADE E DADOS" /><ErrorState error={consents.error} onRetry={() => consents.refetch()} /></Screen>;
  const c = consents.data!.current;
  const when = (p: ConsentPurpose) => (c[p].at ? ` · desde ${brDate(c[p].at!.slice(0, 10))}` : '');

  const toggle = (purpose: ConsentPurpose, granted: boolean) => {
    const go = () => setConsent.mutate({ purpose, granted }, {
      onSuccess: () => toast(granted ? 'Permissão ligada.' : 'Permissão desligada.'),
      onError: (e) => toast(e.message, 'error'),
    });
    if (purpose === 'health' && !granted) {
      return confirmAction('Desligar dados de saúde?', 'Você não vai conseguir registrar medidas, refeições e água, e o seu profissional não poderá enviar exames. O que já está salvo continua até você apagar.', 'Desligar', go);
    }
    go();
  };
  const exportData = async () => {
    try {
      const data = await api<unknown>('/me/export');
      await Share.share({ message: JSON.stringify(data, null, 2), title: 'Meus dados do StayOn' });
    } catch (e) { toast((e as Error).message, 'error'); }
  };
  const eraseHealth = () => confirmAction('Apagar dados de saúde?', 'Apaga para sempre medidas, refeições concluídas e fotos de pratos, água e os arquivos que os profissionais guardaram sobre você. Treinos e conta continuam.', 'Apagar',
    () => wipeHealth.mutate(undefined, { onSuccess: () => toast('Dados de saúde apagados.'), onError: (e) => toast(e.message, 'error') }));

  const row = (purpose: ConsentPurpose, title: string, sub: string, last = false) => (
    <Row gap={12} style={{ minHeight: 64, paddingVertical: 10, borderBottomWidth: last ? 0 : 1, borderBottomColor: t.divider }}>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <T style={{ fontSize: 15, fontFamily: fonts.semibold }}>{title}</T>
        <T style={{ fontSize: 12 }} tone="muted">{sub}{c[purpose].granted ? when(purpose) : ''}</T>
      </View>
      <Switch value={setConsent.isPending && setConsent.variables?.purpose === purpose ? setConsent.variables.granted : c[purpose].granted} onChange={(v) => { if (!setConsent.isPending) toggle(purpose, v); }} label={title} />
    </Row>
  );

  return (
    <Screen>
      <TopBar title="PRIVACIDADE E DADOS" />
      <Group title="PERMISSÕES">
        {row('health', 'Dados de saúde', 'Medidas, refeições, água e exames para acompanhar sua evolução')}
        {row('ai', 'Assistente com IA', 'Deixar o assistente ler seus treinos e dados para responder', true)}
      </Group>
      <T style={{ fontSize: 12, marginTop: -10 }} tone="muted">Você pode mudar quando quiser. Termos de uso aceitos em {c.terms.at ? brDate(c.terms.at.slice(0, 10)) : '—'}.</T>
      <Group title="SEUS DADOS">
        <ListItem icon="download" title="Baixar meus dados" sub="Uma cópia de tudo da sua conta, em arquivo" onPress={exportData} />
        <ListItem icon="trash" title={wipeHealth.isPending ? 'Apagando…' : 'Apagar dados de saúde'} sub="Mantém a conta e os treinos" danger onPress={eraseHealth} last />
      </Group>
      <Group title="DOCUMENTOS">
        <ListItem icon="shield" title="Política de privacidade" onPress={() => router.push('/legal/privacidade')} />
        <ListItem icon="plan" title="Termos de uso" onPress={() => router.push('/legal/termos')} last />
      </Group>
      <Group title="CONTA">
        <ListItem icon="trash" title="Excluir minha conta" sub="Apaga a conta e todos os dados" danger onPress={() => router.push('/conta/excluir')} last />
      </Group>
    </Screen>
  );
}
