package com.morningbean.publicapi.service;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.assertEquals;

class PublicProductServiceTest {

    @Test
    void blankFilterMatchesEverything() {
        assertEquals("%", PublicProductService.containsPattern(null));
        assertEquals("%", PublicProductService.containsPattern("   "));
    }

    @Test
    void containsIsLowerCaseAndTrimmed() {
        assertEquals("%morning bean%", PublicProductService.containsPattern("  Morning Bean "));
        assertEquals("%ឡាតេ%", PublicProductService.containsPattern("ឡាតេ"));
    }

    @Test
    void likeWildcardsInInputAreEscaped() {
        assertEquals("%100\\%%", PublicProductService.containsPattern("100%"));
        assertEquals("%a\\_b%", PublicProductService.containsPattern("a_b"));
        assertEquals("%a\\\\b%", PublicProductService.containsPattern("a\\b"));
    }
}
