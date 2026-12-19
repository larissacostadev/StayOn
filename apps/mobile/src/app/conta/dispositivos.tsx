import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform, View } from 'react-native';
import { useDisconnectDevice, useHealthDevices, useHealthSummary, type HealthDevice } from '@/api/hooks';
import { ErrorState, Loading, useToast } from '@/components/Feedback';
import { Icon, type IconName } from '@/components/Icon';
import { Card, Group, H2, IconTile, ListItem, Note, Row, Screen, TopBar } from '@/components/Layout';
import { T } from '@/components/Text';
import { confirmAction } from '@/lib/confirm';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';

/** Running inside Expo Go: Apple Saúde and Health Connect can't be read there (they need the installed app). */
const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const onWeb = Platform.OS === 'web';
/** Why health data can't be read here, or null when it can. */
const BLOCKED = onWeb ? 'Não dá para ler pelo app da Tela de Início nem pelo navegador.' : inExpoGo ? 'Não dá para ler no Expo Go: precisa da versão instalada do StayOn.' : null;
const HUB = Platform.OS === 'android' ? 'Health Connect' : 'Apple Saúde';
/** The server keeps UTC ("YYYY-MM-DD HH:MM:SS"): show it in the phone's time. */
const syncedAt = (utc: string) => {
  const d = new Date(`${utc.replace(' ', 'T')}Z`);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} às ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const SOURCE_NAME: Record<HealthDevice['source'], string> = { apple_health: 'Apple Saúde', health_connect: 'Health Connect' };

/** How each watch, band or scale reaches the app: always through the phone's health hub. */
const VIA: [IconName, string, string][] = [
  ['watch', 'Apple Watch', 'Já grava no Apple Saúde. Nada a fazer no relógio.'],
  ['watch', 'Mi Band, Redmi Band, Amazfit', `No app Zepp Life, Mi Fitness ou Zepp: Perfil → ${Platform.OS === 'android' ? 'Health Connect' : 'Apple Saúde'} → ativar.`],
  ['watch', 'Garmin', `No app Garmin Connect: Configurações → ${Platform.OS === 'android' ? 'Health Connect' : 'Apple Saúde'} → ativar.`],
  ['scale', 'Balança inteligente', `No app da balança (Zepp Life, Mi Fit, Withings…), ative o envio para o ${HUB}.`],
];

function Summary() {
  const t = useTheme();
  const q = useHealthSummary(7);
  const days = q.data?.days ?? [];
  if (q.isLoading || !days.length) return null;
  const avg = (k: 'steps' | 'sleepMin' | 'restingHr') => { const v = days.map((d) => d[k]).filter((x): x is number => x != null); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };
  const steps = avg('steps'), sleep = avg('sleepMin'), hr = avg('restingHr');
  const tiles: [string, string][] = [
    ['PASSOS/DIA', steps != null ? steps.toLocaleString('pt-BR') : '—'],
    ['SONO', sleep != null ? `${Math.floor(sleep / 60)}h${String(sleep % 60).padStart(2, '0')}` : '—'],
    ['FC REPOUSO', hr != null ? `${hr} bpm` : '—'],
  ];
  return (
    <Card pad={16} gap={10}>
      <H2>Últimos 7 dias</H2>
      <Row gap={8}>
        {tiles.map(([l, v]) => (
          <View key={l} style={{ flex: 1, gap: 4, padding: 12, borderRadius: 16, backgroundColor: t.surface2 }}>
            <T v="label" tone="muted" style={{ fontSize: 11 }}>{l}</T>
            <T style={{ fontFamily: fonts.display, fontSize: 20, lineHeight: 22 }} numberOfLines={1} adjustsFontSizeToFit>{v}</T>
          </View>
        ))}
      </Row>
      <T v="caption" tone="muted">Média dos dias com registro, vindos do {HUB}.</T>
    </Card>
  );
}

export default function Dispositivos() {
  const t = useTheme();
  const toast = useToast();
  const q = useHealthDevices();
  const off = useDisconnectDevice();
  const disconnect = (d: HealthDevice) => confirmAction(`Desconectar ${SOURCE_NAME[d.source]}?`, 'Os dados param de chegar. Os passos e o sono que já vieram ficam, a não ser que você apague em Privacidade e dados.', 'Desconectar',
    () => off.mutate({ id: d.id, erase: false }, { onSuccess: () => toast('Desconectado.'), onError: (e) => toast(e.message, 'error') }));

  return (
    <Screen>
      <TopBar title="DISPOSITIVOS" />
      <T v="bodyS" tone="text2">Relógios, pulseiras e balanças chegam ao StayOn pelo {HUB} do seu celular. Você escolhe lá o que pode ser lido.</T>
      {q.isLoading ? <Loading rows={1} /> : q.isError && !q.data ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <>
          <Group title="CONEXÃO">
            {q.data!.length ? q.data!.map((d, i) => (
              <ListItem key={d.id} icon="heart" title={`${SOURCE_NAME[d.source]}${d.name ? ` · ${d.name}` : ''}`}
                sub={d.lastSyncAt ? `Última sincronização ${syncedAt(d.lastSyncAt)}` : 'Conectado, aguardando a primeira sincronização'}
                right={<T v="caption" tone="brasa">Desconectar</T>} onPress={() => disconnect(d)} last={i === q.data!.length - 1} />
            )) : (
              <Row gap={14} style={{ minHeight: 72, paddingVertical: 10 }}>
                <IconTile name="heart" size={38} />
                <View style={{ flex: 1, gap: 2 }}>
                  <T style={{ fontFamily: fonts.semibold, fontSize: 15 }}>{HUB}</T>
                  <T v="caption" tone="muted">{BLOCKED ?? 'Ainda não conectado.'}</T>
                </View>
              </Row>
            )}
          </Group>
          {BLOCKED ? <Note icon="shield">{onWeb ? 'Ainda não disponível. A Apple e o Google só deixam ler relógio, pulseira e balança em apps baixados da loja. Quando o StayOn estiver na App Store, a conexão é feita por aqui. Nada aqui é simulado.' : <>A Apple e o Google só deixam ler os dados de saúde em apps instalados. Assim que o StayOn tiver a versão instalada, este botão conecta em um toque. Nada aqui é simulado.</>}</Note> : null}
          <Summary />
        </>
      )}
      <Group title="COMO LIGAR SEU APARELHO">
        {VIA.map(([icon, title, sub], i) => <ListItem key={title} icon={icon} title={title} sub={sub} last={i === VIA.length - 1} right={<View />} />)}
      </Group>
      <Row gap={10} style={{ alignItems: 'flex-start' }}>
        <Icon name="lock" size={18} color={t.muted} />
        <T v="caption" tone="muted" style={{ flex: 1 }}>O StayOn só lê. Treinos importados entram como privados no seu histórico. Dá para desconectar a qualquer momento.</T>
      </Row>
    </Screen>
  );
}
