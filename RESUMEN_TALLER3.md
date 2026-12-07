# Resumen completo del Taller 3: modelos de lenguaje, embeddings y Spring AI

> Guía de estudio en español elaborada a partir de `Taller3.pdf` y de los ejemplos Java del repositorio. Los fragmentos son versiones breves para explicar las ideas; los ejemplos que dependen de una API usan la configuración del proyecto.

## 1. Mapa general

Un modelo de lenguaje grande (LLM) recibe texto, lo convierte en representaciones numéricas, procesa el contexto y genera una continuación. El taller recorre varias piezas de ese flujo:

1. **Tokens:** unidades en las que se divide el texto.
2. **IDs:** números que representan cada token en el vocabulario.
3. **Embeddings:** vectores numéricos que representan tokens o textos completos.
4. **Atención:** mecanismo que relaciona partes del contexto entre sí.
5. **Generación:** el modelo predice tokens sucesivos y los convierte de nuevo en texto.
6. **Prompts y contexto externo:** instrucciones, historial y documentos que orientan la respuesta.

Los directorios del proyecto muestran estas ideas en práctica: `01.tokenizer`, `02.embeddings`, `03.langchain4j`, `04.spring-ai` y `05.spring-prompt`.

## 2. ¿Qué es un LLM?

Un LLM es una red neuronal entrenada con grandes cantidades de texto para aprender patrones del lenguaje y predecir qué token es probable que aparezca a continuación. No almacena cada respuesta como una regla escrita: genera una respuesta a partir de patrones aprendidos y del contexto recibido.

La **inteligencia artificial** es el campo general; el **aprendizaje automático** aprende patrones desde datos; el **aprendizaje profundo** usa redes neuronales con muchas capas; y un LLM es un modelo profundo especializado en lenguaje. La IA generativa crea contenido nuevo, como texto, código o imágenes.

Usos frecuentes: asistentes de conversación, resumen, traducción, clasificación, generación de código, extracción de datos y respuestas sobre documentos. La calidad depende del modelo, los datos, las instrucciones y el contexto. Una respuesta fluida no garantiza que sea correcta; conviene contrastar resultados importantes.

### Entrenamiento y adaptación

- **Preentrenamiento:** el modelo aprende regularidades generales a partir de grandes colecciones de texto, normalmente prediciendo el siguiente token.
- **Ajuste fino (fine-tuning):** entrenamiento adicional con datos de una tarea o dominio para adaptar el comportamiento.
- **Uso/inferencia:** se entrega una entrada al modelo y se obtiene una respuesta; en una aplicación normalmente se construye un prompt y se llama al servicio del modelo.

En el código del taller, el modelo no se entrena desde cero: se invoca un modelo remoto compatible con la API de OpenAI, alojado en Groq. Por eso la clave se carga desde `GROQ_API_KEY` y no debe escribirse dentro del código fuente.

## 3. Transformers y generación de texto

La arquitectura Transformer procesa secuencias con mecanismos de atención. En términos simplificados, el texto se convierte en tokens y vectores; las capas del modelo actualizan esos vectores para incorporar relaciones con otros tokens; finalmente una capa produce probabilidades para el siguiente token.

- Un **encoder** crea representaciones contextualizadas de una entrada y resulta útil en tareas de comprensión.
- Un **decoder** genera una secuencia token a token. GPT es una familia de modelos de tipo decoder.
- En cada paso de generación, el modelo calcula posibles siguientes tokens. Una estrategia de selección determina cuál se añade; el proceso se repite hasta alcanzar un límite o una condición de parada.

### Atención y atención causal

La atención permite que una posición de la secuencia dé más peso a otras posiciones relevantes. Por ejemplo, al interpretar “María dejó el libro en la mesa porque estaba mojada”, el contexto ayuda a relacionar “estaba” con el referente adecuado.

En un decoder GPT se usa **atención causal**: al predecir el token siguiente, cada posición puede atender a tokens anteriores, pero no a los futuros. Así se respeta el orden de generación. La atención **multi-cabeza** permite aprender varias relaciones en paralelo. El bloque Transformer suele combinar atención, capas de transformación, normalización y conexiones residuales.

## 4. Tokens, tokenización y vocabulario

Un token puede ser una palabra, parte de una palabra, un signo de puntuación o un símbolo especial. La tokenización transforma texto en tokens. No siempre equivale a separar por espacios: nombres raros, tildes, puntuación y subpalabras pueden producir varios tokens.

El ejemplo `01.tokenizer` usa JTokkit para codificar y decodificar texto según una codificación asociada a un modelo:

```java
EncodingRegistry registry = Encodings.newDefaultEncodingRegistry();
Encoding tokenizer = registry.getEncodingForModel(ModelType.TEXT_DAVINCI_001);

String texto = "Hola, ¿te gusta el té?";
IntArrayList ids = tokenizer.encode(texto);

System.out.println("Cantidad de tokens: " + ids.size());
System.out.println("IDs: " + ids);
System.out.println("Texto reconstruido: " + tokenizer.decode(ids));
```

La codificación elegida importa: los IDs y el conteo dependen del tokenizador/modelo. Los tokens no son necesariamente palabras completas. Enviar más texto suele consumir más tokens, lo que afecta límites de contexto, latencia y costo del servicio.

### Vocabulario y subpalabras

Un vocabulario asigna un ID entero a cada token. Un tokenizador sencillo basado en palabras puede fallar si encuentra una palabra que no vio al construir el vocabulario. Los tokenizadores modernos suelen usar subpalabras y métodos como **Byte Pair Encoding (BPE)**: partes frecuentes se combinan para formar unidades mayores, permitiendo representar palabras conocidas y nuevas sin necesitar una entrada por cada palabra posible.

También se usan tokens especiales para marcar, por ejemplo, el inicio o fin de mensajes, la separación entre documentos o un token desconocido. El significado concreto depende del tokenizador/modelo.

## 5. Embeddings: texto representado como vectores

Un embedding es un vector numérico que representa una unidad de texto. Modelos entrenados hacen que textos con significados o usos relacionados tiendan a quedar cercanos en el espacio vectorial. Los vectores pueden tener cientos de dimensiones; no se interpretan como una lista de definiciones, sino que se comparan mediante operaciones matemáticas.

En el proyecto, LangChain4j carga un modelo ONNX local y transforma una frase en un embedding:

```java
OnnxEmbeddingModel model = new OnnxEmbeddingModel(
        PATH_TO_MODEL, PATH_TO_TOKENIZER, PoolingMode.MEAN);

var embedding = model.embed("Los embeddings representan texto").content();
System.out.println("Dimensión: " + embedding.dimension());
System.out.println("Vector: " + embedding.vectorAsList());
```

La estrategia `MEAN` resume los vectores de tokens de la entrada en una representación agregada. Un embedding de palabra puede usarse para representar tokens dentro de un LLM; los embeddings de frases/documentos sirven también para búsqueda semántica.

## 6. Similitud y búsqueda semántica

La **similitud coseno** compara la orientación de dos vectores. Un valor mayor normalmente indica que los textos son más parecidos según el modelo de embeddings. No mide verdad ni garantiza que dos frases sean equivalentes; es una señal para ordenar resultados.

El módulo `02.embeddings` calcula embeddings de documentos y consulta, luego selecciona el documento con mayor puntaje:

```java
var consulta = model.embed("programación Java").content();
double mejorScore = -1.0;
int mejorIndice = -1;

for (int i = 0; i < embeddings.size(); i++) {
    double score = CosineSimilarity.between(consulta, embeddings.get(i));
    if (score > mejorScore) {
        mejorScore = score;
        mejorIndice = i;
    }
}

System.out.println("Documento más cercano: " + documentos.get(mejorIndice));
System.out.println("Similitud: " + mejorScore);
```

También se puede guardar cada vector junto con su texto y pedir los `k` resultados más cercanos. `InMemoryEmbeddingStore` ilustra este flujo en memoria: calcular embeddings, indexar segmentos, crear un embedding de consulta y recuperar los mejores resultados. Un almacén en memoria se pierde al cerrar el proceso; para una aplicación persistente se necesita un almacén adecuado al entorno.

### Flujo típico

1. Dividir documentos largos en fragmentos manejables.
2. Calcular un embedding por fragmento.
3. Guardar embedding, texto y metadatos en un almacén vectorial.
4. Calcular el embedding de la pregunta.
5. Buscar los fragmentos más similares.
6. Incluir esos fragmentos en el prompt y pedir al LLM una respuesta basada en ellos.

## 7. RAG: generación aumentada con recuperación

**RAG (Retrieval-Augmented Generation)** combina búsqueda y generación. Primero recupera información pertinente desde una colección externa; después entrega esa información al LLM junto con la pregunta. Así la respuesta puede apoyarse en datos específicos que no necesariamente estaban en el entrenamiento del modelo.

RAG no vuelve infalible al sistema. Si los documentos no contienen la respuesta, la búsqueda recupera fragmentos incorrectos o el prompt no delimita bien el contexto, la respuesta puede seguir siendo errónea. Es recomendable pedir que use el contexto disponible y que indique cuando no encuentra información suficiente.

El PDF introduce Spring AI con el concepto de RAG, almacenes vectoriales y carga de documentos. El repositorio incluye una búsqueda semántica pequeña en LangChain4j, que cubre la etapa de recuperación; no se debe confundir esa demostración con un pipeline RAG completo si todavía no se conecta el resultado recuperado al prompt de generación.

## 8. Prompts, roles y parámetros

Un **prompt** es la entrada completa que recibe el modelo. Puede incluir instrucciones de sistema, la petición del usuario, historial y contexto recuperado.

- **System prompt:** define el rol, límites o estilo general del asistente.
- **User prompt:** expresa la tarea o pregunta concreta.
- **Contexto:** información auxiliar que debe tenerse en cuenta.
- **Plantilla:** prompt con marcadores que se reemplazan al ejecutar la solicitud.

En `03.langchain4j`, la interfaz declara instrucciones y parámetros:

```java
@SystemMessage("""
    Eres un asistente de programación.
    Responde en un máximo de cinco líneas.
    """)
interface AsistenteProgramacion {
    String responderPregunta(String pregunta);

    @UserMessage("""
        Responde la pregunta {{pregunta}}.
        Si hace falta, usa este contexto: {{contexto}}
        """)
    String consultar(@V("pregunta") String pregunta,
                     @V("contexto") String contexto);
}
```

El ejemplo separa las instrucciones generales de los valores variables. En Spring AI, `05.spring-prompt` carga plantillas de recursos y asigna el parámetro `pregunta` en el controlador. Esto facilita mantener instrucciones y contenido fuera del código Java.

Parámetros como la **temperatura** influyen en la variación de las respuestas: valores bajos suelen hacer la salida más consistente y valores mayores pueden diversificarla. El efecto preciso depende del modelo y de sus parámetros disponibles. Para extracción estructurada, clasificación o respuestas exactas conviene limitar la variación y definir claramente el formato esperado.

## 9. Salidas estructuradas

Una salida estructurada convierte la respuesta en un tipo de datos que el programa puede usar, en vez de depender de texto libre. En el proyecto se pide extraer nombre y edad a un `record`:

```java
record Persona(String nombre, Integer edad) {}

interface Extractor {
    @UserMessage("Extrae nombre y edad del texto: {{texto}}")
    Persona extraerInformacionPersona(@V("texto") String texto);
}
```

Esto es útil para integrar el resultado con lógica Java. Aun así, se debe validar: el modelo puede omitir campos, interpretar mal una frase o producir valores fuera de lo esperado.

## 10. Memoria de conversación

Sin memoria, cada llamada puede ser independiente. La memoria guarda mensajes anteriores y los incorpora al contexto para que la conversación mantenga continuidad. El ejemplo usa `MessageWindowChatMemory` con una ventana de diez mensajes:

```java
ChatMemory memoria = MessageWindowChatMemory.builder()
        .maxMessages(10)
        .build();

var chat = AiServices.builder(MiChat.class)
        .chatModel(chatModel)
        .chatMemory(memoria)
        .build();
```

Una ventana limitada reduce el crecimiento del contexto, pero puede descartar detalles antiguos. En una aplicación real hay que decidir qué conversaciones conservar, durante cuánto tiempo y cómo proteger esos datos.

## 11. Function calling: herramientas para actuar

El *function calling* permite que el modelo solicite una función que la aplicación expone. El modelo decide cuándo necesita la herramienta; el programa ejecuta el método y devuelve el resultado para que el modelo redacte una respuesta. La función se ejecuta en la aplicación, no dentro del modelo.

El taller registra una herramienta de fecha y hora:

```java
class MisHerramientas {
    @Tool("Obtiene la fecha y hora actual")
    public String obtenerFechaHora() {
        return LocalDateTime.now().toString();
    }
}

var asistente = AiServices.builder(MiAsistente.class)
        .chatModel(chatModel)
        .tools(new MisHerramientas())
        .build();
```

Las herramientas deben tener un propósito claro y validar sus entradas. Solo conviene exponer operaciones que la aplicación realmente necesita y que puede controlar.

## 12. Respuesta en streaming

En una respuesta normal, la aplicación espera el texto completo. En *streaming*, recibe fragmentos a medida que se generan y puede mostrarlos de inmediato. Esto mejora la sensación de rapidez, aunque no necesariamente reduce el tiempo total de generación.

LangChain4j ofrece un `StreamingChatResponseHandler` con eventos como `onPartialResponse`, `onCompleteResponse` y `onError`. La interfaz debe manejar esos eventos y comunicar errores al usuario.

## 13. Spring AI y API REST del proyecto

`04.spring-ai` y `05.spring-prompt` crean controladores REST. El primero recibe la pregunta como parámetro GET; el segundo recibe un JSON por POST y utiliza plantillas separadas.

Ejemplo conceptual de `05.spring-prompt`:

```java
@PostMapping("/chat")
String chat(@RequestBody ChatRequest request) {
    return chatClient.prompt()
            .system(s -> s.text(systemPrompt))
            .user(u -> u.text(userPrompt)
                    .param("pregunta", request.message()))
            .call()
            .content();
}
```

El `ChatClient` arma la solicitud y llama al proveedor configurado en `application.yml`. El `SimpleLoggerAdvisor` registra la interacción para depuración. Al registrar solicitudes, hay que evitar dejar claves o datos privados en logs.

Configuración relevante incluida en el proyecto:

```yaml
spring:
  ai:
    openai:
      api-key: ${GROQ_API_KEY}
      base-url: "https://api.groq.com/openai/v1"
      chat:
        model: "qwen/qwen3.8-27b"
```

La clave se lee desde el entorno/archivo `.env`; nunca se debe publicar en Git. El modelo, proveedor, nombres de configuración y disponibilidad pueden cambiar, así que conviene revisar la configuración instalada cuando se ejecute el proyecto.

## 14. Cómo se conectan las piezas del taller

| Concepto | Ejemplo en el repositorio | Resultado |
|---|---|---|
| Tokenización | `01.tokenizer` | Texto ↔ IDs de tokens |
| Embeddings | `02.embeddings/EmbeddingsModelMain` | Texto → vector |
| Similitud | `SimilitudMain` y `BusquedaSemanticaMain` | Comparación entre vectores |
| Índice vectorial | `InMemoryEmbeddingStoreMain` | Recuperación de fragmentos cercanos |
| Asistente/prompt | `03.langchain4j` | Instrucciones y contexto enviados al modelo |
| Memoria | `ChatMemoryMain` | Conversación con contexto reciente |
| Herramientas | `FunctionCallingMain` | Llamada a métodos Java |
| Salida estructurada | `StructuredOutputMain` | Respuesta convertida a `Persona` |
| Streaming | `ChatStreamingModelMain` | Respuesta por fragmentos |
| API web | `04.spring-ai` y `05.spring-prompt` | Endpoint REST de chat |

## 15. Detalles del código que conviene revisar

- En `BusquedaSemanticaMain`, el contador `index` debe incrementarse en cada iteración. Tal como está, todos los mensajes impresos muestran el mismo número de documento, aunque el índice del mejor resultado se actualice.
- En `ChatStreamingModelMain`, el bucle `while (count.get() > 8)` comienza con `count = 1` y el manejador no incrementa ese contador. La condición es falsa desde el principio, así que el método principal no espera a que termine el streaming. Hay que coordinar la espera con un contador, `CountDownLatch`, `CompletableFuture` u otra señal que cambie al completarse.
- `BusquedaSemanticaMain` define rutas absolutas de Windows para el modelo ONNX y el tokenizador. Para que funcione en otra máquina, conviene usar rutas relativas al proyecto o recursos empaquetados.
- El nombre de un modelo configurado puede dejar de estar disponible en el proveedor. Mantén el nombre y la URL de API en configuración externa para facilitar cambios.

## 16. Glosario breve

- **LLM:** modelo grande de lenguaje entrenado para procesar y generar texto.
- **Token:** unidad de texto definida por un tokenizador.
- **Vocabulario:** conjunto de tokens y sus IDs.
- **Embedding:** vector que representa texto y permite comparaciones semánticas.
- **Transformer:** arquitectura basada en atención que procesa secuencias.
- **Atención causal:** atención que en generación solo permite mirar posiciones anteriores.
- **Prompt:** instrucciones y contenido entregados al modelo.
- **Context window:** cantidad limitada de tokens que el modelo puede considerar en una llamada.
- **RAG:** recuperación de información relevante más generación de una respuesta.
- **Vector store:** sistema para guardar y buscar embeddings junto con sus datos.
- **Streaming:** entrega de la respuesta en fragmentos mientras se genera.
- **Function calling:** mecanismo para que el modelo pida a la aplicación ejecutar una herramienta.

## 17. Idea final para estudiar

Sigue el recorrido de una pregunta dentro de una aplicación: el texto se tokeniza; el modelo lo procesa como vectores con información posicional y atención; las instrucciones, el historial o documentos recuperados aportan contexto; el modelo genera una respuesta; y la aplicación puede convertirla en texto, estructura, una llamada a herramienta o una respuesta REST. Entender cada etapa ayuda a decidir dónde corregir un resultado: tokenizador, contexto, recuperación, prompt, parámetros o manejo de la respuesta.
