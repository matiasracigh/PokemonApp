import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

const API_URL = "https://pokeapi.co/api/v2/pokemon?limit=50";

/**
 * App.js
 * - Reemplazá el contenido de App.js con este componente.
 * - Usa fetch nativo + useEffect para la carga inicial.
 * - Mantiene búsqueda después del refresh.
 */
export default function App() {
  const [pokemons, setPokemons] = useState([]);
  const [loading, setLoading] = useState(true); // spinner inicial
  const [refreshing, setRefreshing] = useState(false); // pull-to-refresh
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");

  // Cache simple en memoria para evitar flicker entre re-fetch en la misma sesión
  const cacheRef = useRef(null);

  // Abort controller para cancelar requests si es necesario
  const abortControllerRef = useRef(null);

  /**
   * fetchPokemons
   * - isRefresh: indica si fue llamado por pull-to-refresh
   */
  const fetchPokemons = useCallback(async (isRefresh = false) => {
    // cancelar request anterior si existe
    if (abortControllerRef.current) {
      try {
        abortControllerRef.current.abort();
      } catch (e) {}
    }
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    if (controller) abortControllerRef.current = controller;

    // seteo de estados según si es refresh o carga inicial
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      // Si teníamos cache y no es refresh hacemos un uso responsable (esto es opcional)
      // pero por criterio del ejercicio *mostramos spinner al abrir la app*, así que no tomamos cache en la carga inicial.
      const response = await fetch(API_URL, controller ? { signal: controller.signal } : {});
      if (!response.ok) {
        throw new Error(`Error de red: ${response.status}`);
      }
      const data = await response.json();
      const list = Array.isArray(data.results) ? data.results : [];

      setPokemons(list);
      cacheRef.current = list;
      setError(null);
    } catch (err) {
      // Si fue cancelación, no setear error
      if (err && err.name === "AbortError") {
        // request abortado -> ignorar
        return;
      }
      // mensaje de error amigable
      setError(err?.message ?? "Error de red desconocido");
    } finally {
      if (isRefresh) setRefreshing(false);
      else setLoading(false);
      abortControllerRef.current = null;
    }
  }, []);

  // carga inicial con useEffect (obligatorio por la consigna)
  useEffect(() => {
    fetchPokemons(false);
    return () => {
      if (abortControllerRef.current) {
        try {
          abortControllerRef.current.abort();
        } catch (e) {}
      }
    };
  }, [fetchPokemons]);

  // pull-to-refresh handler
  const onRefresh = useCallback(() => {
    fetchPokemons(true);
  }, [fetchPokemons]);

  // Filtrado optimizado con useMemo (case-insensitive)
  const filteredPokemons = useMemo(() => {
    const q = (search || "").trim().toLowerCase();
    if (q === "") return pokemons;
    return pokemons.filter((p) => p.name.toLowerCase().includes(q));
  }, [pokemons, search]);

  // Row memoizado para evitar re-renders innecesarios
  const PokemonRow = useCallback(({ name }) => {
    return (
      <View style={styles.card}>
        <Text style={styles.name}>{name}</Text>
      </View>
    );
  }, []);

  // Si está cargando por primera vez mostramos ActivityIndicator (criterio de aceptación)
  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" />
        <Text style={{ marginTop: 12 }}>Cargando pokémon...</Text>

        {/* Opcional: skeleton visual simple (no obligatorio, pero útil) */}
        <View style={{ marginTop: 20, width: "90%" }}>
          {[0, 1, 2, 3, 4].map((i) => (
            <View key={i} style={styles.skeletonItem} />
          ))}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Input de búsqueda */}
      <View style={styles.searchRow}>
        <TextInput
          placeholder="Buscar Pokémon..."
          value={search}
          onChangeText={setSearch}
          autoCorrect={false}
          autoCapitalize="none"
          style={styles.input}
          accessibilityLabel="Buscar Pokémon"
          returnKeyType="search"
        />
        {search.length > 0 && (
          <Pressable
            onPress={() => setSearch("")}
            style={styles.clearBtn}
            accessibilityLabel="Limpiar búsqueda"
          >
            <Text style={styles.clearText}>✕</Text>
          </Pressable>
        )}
      </View>

      {/* Banner de error no bloqueante si ya hay datos en pantalla */}
      {error && pokemons.length > 0 && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>Error al actualizar: {error}</Text>
          <Text style={styles.errorBannerSub}>Desliza hacia abajo para reintentar</Text>
        </View>
      )}

      {/* Lista (siempre renderizamos FlatList para que RefreshControl funcione incluso con lista vacía) */}
      <FlatList
        data={filteredPokemons}
        keyExtractor={(item) => item.name}
        renderItem={({ item }) => <PokemonRow name={item.name} />}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        contentContainerStyle={
          filteredPokemons.length === 0 ? styles.flatEmptyContainer : undefined
        }
        initialNumToRender={12}
        maxToRenderPerBatch={12}
        windowSize={5}
        removeClippedSubviews={Platform.OS === "android"}
        ListEmptyComponent={() => (
          <View style={styles.center}>
            {error ? (
              <>
                <Text style={styles.errorText}>Error: {error}</Text>
                <Text style={{ marginTop: 6 }}>
                  Pueden intentar nuevamente deslizando hacia abajo.
                </Text>
                <Pressable
                  onPress={() => fetchPokemons(true)}
                  style={styles.retryBtn}
                >
                  <Text style={styles.retryText}>Reintentar ahora</Text>
                </Pressable>
              </>
            ) : (
              <Text>No se encontraron resultados</Text>
            )}
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 12,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    fontSize: 16,
    backgroundColor: "#fff",
  },
  clearBtn: {
    marginLeft: 8,
    padding: 8,
  },
  clearText: {
    fontSize: 16,
    color: "#666",
  },
  card: {
    padding: 14,
    marginBottom: 8,
    backgroundColor: "#f6f6f6",
    borderRadius: 10,
    elevation: 0.5,
  },
  name: {
    fontSize: 16,
    textTransform: "capitalize",
  },
  retryBtn: {
    marginTop: 12,
    backgroundColor: "#1976D2",
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  retryText: {
    color: "#fff",
    fontWeight: "600",
  },
  errorText: {
    color: "red",
    fontWeight: "600",
  },
  errorBanner: {
    backgroundColor: "#fdecea",
    borderRadius: 8,
    padding: 10,
    marginBottom: 8,
  },
  errorBannerText: {
    color: "#b00020",
    fontWeight: "600",
  },
  errorBannerSub: {
    color: "#b00020",
    fontSize: 12,
    marginTop: 4,
  },
  flatEmptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  skeletonItem: {
    height: 48,
    backgroundColor: "#eee",
    borderRadius: 8,
    marginBottom: 10,
  },
});
